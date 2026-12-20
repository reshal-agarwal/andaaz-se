import type {
  AgentTraceEvent,
  AskKitchenResponse,
  AwsStatus,
  AlignedStep,
  ClipJob,
  NarrationResponse,
  RecipeResult,
  SavedRecipeSummary,
  ShareRecipeResponse,
  SpeakStepResponse,
} from "./types";

// Local dev uses the Vite proxy; a deployed build points at the Lambda Function URL.
const API_BASE = (import.meta.env.VITE_API_BASE as string | undefined)?.replace(/\/$/, "") || "/api";

export async function fetchAwsStatus(): Promise<AwsStatus> {
  const res = await fetch(`${API_BASE}/aws-status`);
  if (!res.ok) throw new Error("Failed to check AWS status");
  return res.json();
}

export async function fetchDemoRecipe(): Promise<RecipeResult> {
  const res = await fetch(`${API_BASE}/demo`);
  if (!res.ok) throw new Error("Failed to load demo recipe");
  return res.json();
}

export async function fetchSavedRecipes(): Promise<SavedRecipeSummary[]> {
  const res = await fetch(`${API_BASE}/recipes`);
  if (!res.ok) throw new Error("Failed to load DynamoDB Recipe Vault");
  return res.json();
}

export async function fetchSavedRecipeById(recipeId: string): Promise<RecipeResult> {
  const res = await fetch(`${API_BASE}/recipes/${encodeURIComponent(recipeId)}`);
  if (!res.ok) throw new Error("Failed to fetch saved recipe");
  return res.json();
}

export async function translateRecipe(
  recipe: RecipeResult,
  targetLanguageCode: string
): Promise<RecipeResult> {
  const res = await fetch(`${API_BASE}/translate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ recipe, target_language_code: targetLanguageCode }),
  });
  if (!res.ok) throw new Error("Amazon Translate failed");
  return res.json();
}

export async function speakStepPolly(
  text: string,
  languageCode = "en-IN"
): Promise<SpeakStepResponse> {
  const res = await fetch(`${API_BASE}/speak`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text, language_code: languageCode }),
  });
  if (!res.ok) throw new Error("Amazon Polly narration failed");
  return res.json();
}

export async function shareRecipeSns(
  recipe: RecipeResult,
  recipientNote = "Shared from Andaaz Se"
): Promise<ShareRecipeResponse> {
  const res = await fetch(`${API_BASE}/share`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ recipe, recipient_note: recipientNote }),
  });
  if (!res.ok) throw new Error("Amazon SNS share failed");
  return res.json();
}

export async function requestPresignedUpload(
  filename: string,
  contentType: string
): Promise<{ upload_url: string | null; s3_uri: string; object_key: string; mock_mode: boolean }> {
  const res = await fetch(`${API_BASE}/upload-url`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ filename, content_type: contentType }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || "Failed to request upload URL");
  }
  return res.json();
}

export async function uploadVideoToPresignedUrl(uploadUrl: string, file: File): Promise<void> {
  const res = await fetch(uploadUrl, {
    method: "PUT",
    headers: { "Content-Type": file.type || "video/mp4" },
    body: file,
  });
  if (!res.ok) {
    throw new Error(`S3 upload failed (${res.status}). Check S3 CORS configuration.`);
  }
}

export async function analyzeCookingVideo(
  payload: {
    dish_hint: string;
    video_s3_uri?: string | null;
    custom_transcript?: string | null;
    captured_frames_base64?: string[];
    use_demo?: boolean;
  },
  onTrace?: (event: AgentTraceEvent) => void
): Promise<RecipeResult> {
  // Streamed NDJSON: one line per pipeline stage, then the recipe (or an error).
  const res = await fetch(`${API_BASE}/analyze/stream`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok || !res.body) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || "Analysis pipeline failed");
  }
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (value) buffer += value;
    const lines = buffer.split("\n");
    buffer = done ? "" : lines.pop() ?? "";
    for (const line of lines) {
      if (!line.trim()) continue;
      const msg = JSON.parse(line);
      if (msg.type === "trace") onTrace?.(msg.event as AgentTraceEvent);
      else if (msg.type === "result") return msg.recipe as RecipeResult;
      else if (msg.type === "error") throw new Error(msg.message || "Analysis pipeline failed");
    }
    if (done) throw new Error("The analysis ended without a recipe. Please try again.");
  }
}

export async function askKitchenAssistant(payload: {
  question: string;
  recipe: RecipeResult;
  current_step_number?: number;
}): Promise<AskKitchenResponse> {
  const res = await fetch(`${API_BASE}/ask`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || "Assistant failed");
  }
  return res.json();
}

/**
 * Extract evenly spaced JPEG keyframes right inside the browser using <video> + <canvas>
 * so zero local ffmpeg installation is needed.
 */
export async function extractVideoKeyframes(file: File, count = 6): Promise<string[]> {
  return new Promise((resolve) => {
    const video = document.createElement("video");
    const objectUrl = URL.createObjectURL(file);
    video.src = objectUrl;
    video.muted = true;
    video.playsInline = true;

    const cleanup = () => URL.revokeObjectURL(objectUrl);

    video.onerror = () => {
      cleanup();
      resolve([]);
    };

    video.onloadedmetadata = async () => {
      const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 30;
      const canvas = document.createElement("canvas");
      const maxWidth = 640;
      const scale = Math.min(1, maxWidth / (video.videoWidth || 640));
      canvas.width = Math.round((video.videoWidth || 640) * scale);
      canvas.height = Math.round((video.videoHeight || 360) * scale);
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        cleanup();
        resolve([]);
        return;
      }

      const frames: string[] = [];
      for (let i = 0; i < count; i++) {
        const targetTime = Math.min(duration - 0.2, ((i + 0.5) / count) * duration);
        await new Promise<void>((seekResolve) => {
          // Browser recordings (WebM) can lack seek metadata, so never wait forever on a seek.
          const timeout = window.setTimeout(() => seekResolve(), 2500);
          video.onseeked = () => {
            window.clearTimeout(timeout);
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            frames.push(canvas.toDataURL("image/jpeg", 0.72));
            seekResolve();
          };
          video.currentTime = Math.max(0, targetTime);
        });
      }
      cleanup();
      resolve(frames);
    };
  });
}

export async function startAiClip(payload: {
  recipe_id: string;
  dish_name: string;
  step: AlignedStep;
}): Promise<ClipJob> {
  const res = await fetch(`${API_BASE}/clips`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || "Amazon Nova Reel failed to start");
  }
  return res.json();
}

export async function fetchAiClipStatus(job: ClipJob): Promise<ClipJob> {
  // The prompt stays in the browser: a whole-recipe prompt is too long for a URL.
  const params = new URLSearchParams({ job_id: job.job_id, step_number: String(job.step_number) });
  const res = await fetch(`${API_BASE}/clips/status?${params.toString()}`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || "Amazon Nova Reel status check failed");
  }
  const latest: ClipJob = await res.json();
  return { ...latest, prompt: job.prompt };
}

export async function startFullRecipeVideo(recipe: RecipeResult): Promise<ClipJob> {
  const res = await fetch(`${API_BASE}/full-video`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ recipe }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || "Couldn't start the full recipe video");
  }
  return res.json();
}

export async function narrateFullRecipe(recipe: RecipeResult, languageCode: string): Promise<NarrationResponse> {
  const res = await fetch(`${API_BASE}/narration`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ recipe, language_code: languageCode }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || "Couldn't make the recipe audio");
  }
  return res.json();
}
