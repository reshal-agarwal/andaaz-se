import React, { useEffect, useRef, useState } from "react";
import { AudioLines, ChefHat, Clapperboard, Download, Film, Headphones, Loader2, Square, Wand2 } from "lucide-react";
import { fetchAiClipStatus, narrateFullRecipe, startFullRecipeVideo } from "../api";
import { useApp } from "../AppState";
import { navigate } from "../router";
import { useSpeaker } from "../speech";
import type { ClipJob } from "../types";
import { Card, PageHeader } from "../components/Layout";
import { PrimaryButton, SecondaryButton } from "./shared";

const FULL_VIDEO_STEP = 0;
const POLL_MS = { mock: 1500, "aws-live": 15000 } as const;
const MAX_POLLS = 120; // 30 minutes in live mode

function useElapsed(running: boolean): number {
  const [sec, setSec] = useState(0);
  useEffect(() => {
    if (!running) {
      setSec(0);
      return;
    }
    const t = window.setInterval(() => setSec((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [running]);
  return sec;
}

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export const FullMediaPage: React.FC = () => {
  const { recipe, language, clips, setClip, narrations, setNarration, loadDemo } = useApp();
  const { speak, stop, speaking } = useSpeaker();
  const [audioBusy, setAudioBusy] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const timers = useRef<number[]>([]);
  const pollingFor = useRef<string | null>(null);

  const recipeId = recipe?.recipe_id ?? "";
  const videoState = clips[`${recipeId}:${FULL_VIDEO_STEP}`] ?? {};
  const job = videoState.job;
  const videoBusy = Boolean(videoState.starting || job?.status === "in_progress");
  const elapsed = useElapsed(videoBusy);

  const voice = language === "hi" ? "hi-IN" : "en-IN";
  const narration = narrations[`${recipeId}:${voice}`];

  useEffect(() => {
    return () => {
      timers.current.forEach((t) => window.clearTimeout(t));
      timers.current = [];
      pollingFor.current = null;
      stop();
    };
  }, [stop]);

  const poll = (j: ClipJob, attempt: number, rid: string) => {
    pollingFor.current = j.job_id;
    const t = window.setTimeout(async () => {
      try {
        const latest = await fetchAiClipStatus(j);
        if (latest.status === "in_progress" && attempt < MAX_POLLS) {
          setClip(rid, FULL_VIDEO_STEP, { job: latest });
          if (pollingFor.current === j.job_id) poll(latest, attempt + 1, rid);
          return;
        }
        setClip(rid, FULL_VIDEO_STEP, {
          job: latest,
          error: latest.status === "in_progress" ? "This is taking unusually long. Please try again." : undefined,
        });
      } catch (err) {
        setClip(rid, FULL_VIDEO_STEP, { job: j, error: err instanceof Error ? err.message : "Status check failed" });
      }
      if (pollingFor.current === j.job_id) pollingFor.current = null;
    }, POLL_MS[j.mode]);
    timers.current.push(t);
  };

  // Pick polling back up if the user left this page while the video was still being made.
  useEffect(() => {
    if (job?.status === "in_progress" && !videoState.error && pollingFor.current !== job.job_id) poll(job, 1, recipeId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recipeId]);

  if (!recipe) {
    return (
      <Card className="py-12 text-center">
        <ChefHat className="mx-auto h-10 w-10 text-[#B83B1D]" />
        <h2 className="mt-3 text-lg font-bold text-[#231915]">No recipe yet</h2>
        <p className="mt-1 text-sm text-[#6B564B]">Make a recipe first, or open the sample recipe.</p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <PrimaryButton onClick={() => navigate("/record")}>Record a video</PrimaryButton>
          <SecondaryButton onClick={() => void loadDemo()}>See the sample</SecondaryButton>
        </div>
      </Card>
    );
  }

  const shots = Math.min(recipe.steps.length, 20);
  const videoSeconds = shots * 6;

  const makeVideo = async () => {
    setClip(recipeId, FULL_VIDEO_STEP, { starting: true });
    try {
      const started = await startFullRecipeVideo(recipe);
      setClip(recipeId, FULL_VIDEO_STEP, { job: started });
      poll(started, 1, recipeId);
    } catch (err) {
      setClip(recipeId, FULL_VIDEO_STEP, { error: err instanceof Error ? err.message : "Couldn't start the video" });
    }
  };

  const makeAudio = async () => {
    setAudioBusy(true);
    setAudioError(null);
    try {
      setNarration(`${recipeId}:${voice}`, await narrateFullRecipe(recipe, voice));
    } catch {
      setAudioError("Sorry, we couldn't make the audio. Please try again.");
    } finally {
      setAudioBusy(false);
    }
  };

  const makeBoth = () => {
    if (!videoBusy) void makeVideo();
    if (!audioBusy) void makeAudio();
  };

  const playOnDevice = () => {
    if (!narration) return;
    if (speaking) stop();
    else void speak(narration.script.split("\n\n"), voice);
  };

  return (
    <>
      <PageHeader
        eyebrow="Whole recipe"
        title="The full recipe as one video and one audio file"
        description={`Turn all ${recipe.steps.length} steps of ${recipe.dish_name} into a single video you can watch and a single audio file you can listen to while you cook. Both can be downloaded and shared.`}
        actions={
          <PrimaryButton onClick={makeBoth} disabled={videoBusy && audioBusy}>
            <Wand2 className="h-4 w-4" />
            Make full video &amp; audio
          </PrimaryButton>
        }
      />

      <div className="grid gap-6 lg:grid-cols-2">
        {/* ---------- Full video ---------- */}
        <Card>
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-lg font-bold text-[#231915]">
                <Film className="h-5 w-5 text-[#5B3A82]" /> Full recipe video
              </h2>
              <p className="mt-1 text-sm text-[#6B564B]">
                {shots} scenes, one per step, about {videoSeconds} seconds long.
              </p>
            </div>
            {!videoBusy && (
              <SecondaryButton onClick={() => void makeVideo()} className="shrink-0 px-4 py-2.5">
                <Clapperboard className="h-4 w-4" />
                {job ? "Make again" : "Make video"}
              </SecondaryButton>
            )}
          </div>

          {videoBusy && (
            <div className="mt-5 rounded-2xl bg-[#FAF6FD] p-4">
              <p className="flex items-center gap-2 text-sm font-semibold text-[#4A2E6B]">
                <Loader2 className="h-4 w-4 animate-spin" /> Making your video… {clock(elapsed)}
              </p>
              <p className="mt-1 text-xs text-[#5E4E6B]">
                A full recipe video usually takes 5 to 10 minutes. You can use the rest of the app meanwhile; come back here to see it.
              </p>
            </div>
          )}

          {job?.status === "completed" && job.video_url && (
            <div className="mt-5">
              <div className="relative overflow-hidden rounded-2xl">
                <video src={job.video_url} controls playsInline className="aspect-video w-full bg-black" />
                <span className="absolute left-2 top-2 rounded-md bg-[#5B3A82]/90 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                  AI illustration, not Dadi&apos;s footage
                </span>
              </div>
              {job.download_url && (
                <a
                  href={job.download_url}
                  className="mt-3 inline-flex items-center gap-2 rounded-xl bg-[#5B3A82] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#4A2E6B]"
                >
                  <Download className="h-4 w-4" /> Download video (MP4)
                </a>
              )}
            </div>
          )}

          {job?.status === "completed" && !job.video_url && (
            <p className="mt-5 rounded-2xl bg-[#FAF6FD] p-4 text-sm text-[#5E4E6B]">
              Full videos are switched off in sample mode. Your video will appear here once the app is fully connected.
            </p>
          )}

          {(job?.status === "failed" || videoState.error) && (
            <p role="alert" className="mt-5 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
              Sorry, we couldn&apos;t make the video. Please try again in a moment.
            </p>
          )}

          {!job && !videoBusy && !videoState.error && (
            <ol className="mt-5 space-y-2">
              {recipe.steps.slice(0, shots).map((s) => (
                <li key={s.step_number} className="flex gap-2.5 text-sm text-[#4A3830]">
                  <span className="font-mono text-xs text-[#A08A7E]">{clock((s.step_number - 1) * 6)}</span>
                  {s.title}
                </li>
              ))}
            </ol>
          )}
        </Card>

        {/* ---------- Full audio ---------- */}
        <Card>
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-lg font-bold text-[#231915]">
                <AudioLines className="h-5 w-5 text-[#2E6F40]" /> Full recipe audio
              </h2>
              <p className="mt-1 text-sm text-[#6B564B]">
                Ingredients, then every step, read in {voice === "hi-IN" ? "Hindi" : "English"}. Change the language on the Recipe page.
              </p>
            </div>
            {!audioBusy && (
              <SecondaryButton onClick={() => void makeAudio()} className="shrink-0 px-4 py-2.5">
                <Headphones className="h-4 w-4" />
                {narration ? "Make again" : "Make audio"}
              </SecondaryButton>
            )}
          </div>

          {audioBusy && (
            <p className="mt-5 flex items-center gap-2 rounded-2xl bg-[#EFFAF2] p-4 text-sm font-semibold text-[#1B4326]">
              <Loader2 className="h-4 w-4 animate-spin" /> Recording the narration… usually under 30 seconds.
            </p>
          )}

          {audioError && (
            <p role="alert" className="mt-5 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
              {audioError}
            </p>
          )}

          {narration && !audioBusy && (
            <div className="mt-5 space-y-3">
              {narration.audio_url ? (
                <>
                  <audio src={narration.audio_url} controls className="w-full" />
                  {narration.download_url && (
                    <a
                      href={narration.download_url}
                      className="inline-flex items-center gap-2 rounded-xl bg-[#2E6F40] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#245832]"
                    >
                      <Download className="h-4 w-4" /> Download audio (MP3)
                    </a>
                  )}
                </>
              ) : (
                <>
                  <p className="rounded-2xl bg-[#FFF4E0] p-4 text-sm text-[#7A5A12]">
                    In sample mode we can&apos;t make an audio file, but you can listen with this device&apos;s voice.
                  </p>
                  <PrimaryButton onClick={playOnDevice} className="bg-[#2E6F40] hover:bg-[#245832]">
                    {speaking ? <Square className="h-4 w-4 fill-current" /> : <Headphones className="h-4 w-4" />}
                    {speaking ? "Stop" : "Listen now"}
                  </PrimaryButton>
                </>
              )}
              <details className="text-sm text-[#4A3830]">
                <summary className="cursor-pointer font-semibold">Read the narration</summary>
                <div className="mt-2 max-h-72 space-y-2 overflow-y-auto rounded-2xl bg-[#FDF8F3] p-4 leading-relaxed">
                  {narration.script.split("\n\n").map((p, i) => (
                    <p key={i}>{p}</p>
                  ))}
                </div>
              </details>
            </div>
          )}
        </Card>
      </div>
    </>
  );
};
