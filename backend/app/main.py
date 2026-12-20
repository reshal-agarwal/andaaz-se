"""FastAPI backend server for Andaaz Se."""

from __future__ import annotations

import json
import queue
import threading
import uuid

from fastapi import FastAPI, HTTPException
from fastapi.responses import StreamingResponse
from fastapi.middleware.cors import CORSMiddleware

from .agent import (
    answer_kitchen_question,
    get_vault_recipe_by_id,
    list_vault_recipes,
    run_recipe_alignment_pipeline,
    share_recipe_pipeline,
    speak_step_pipeline,
    translate_recipe_pipeline,
)
from .aws_clients import create_presigned_upload_url
from .clips import get_clip_job, start_clip_job, start_full_video_job
from .narration import narrate_recipe
from .config import get_settings
from .demo_data import get_demo_recipe
from .schemas import (
    AnalyzeVideoRequest,
    AskKitchenRequest,
    AskKitchenResponse,
    ClipJobResponse,
    FullRecipeRequest,
    GenerateClipRequest,
    NarrationResponse,
    RecipeResult,
    SavedRecipeSummary,
    ShareRecipeRequest,
    ShareRecipeResponse,
    SpeakStepRequest,
    SpeakStepResponse,
    TranslateRecipeRequest,
    UploadUrlRequest,
    UploadUrlResponse,
)

settings = get_settings()

app = FastAPI(
    title="Andaaz Se API",
    description=(
        "Turn Dadi's Hinglish cooking commentary & unspoken gestures into beginner-proof recipes using "
        "S3, Transcribe, Rekognition, Strands Agents, Bedrock (Nova Pro + Nova Reel), DynamoDB, Polly, Translate, and SNS."
    ),
    version="0.2.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_origin, "http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "andaaz-se-backend"}


@app.get("/api/aws-status")
def aws_status() -> dict[str, object]:
    """Report current AWS connection mode & configured services."""
    s = get_settings()
    return {
        "use_mock_aws": s.use_mock_aws,
        "has_aws_credentials": s.has_aws_credentials,
        "aws_region": s.aws_region,
        "s3_bucket_name": s.s3_bucket_name,
        "dynamodb_table_name": s.dynamodb_table_name,
        "bedrock_model_id": s.bedrock_model_id,
        "polly_voice_id": s.polly_voice_id,
        "transcribe_languages": s.language_options,
        "services": [
            "Amazon S3",
            "Amazon Transcribe",
            "Amazon Rekognition",
            "Strands Agents",
            "Amazon Bedrock (Nova Pro)",
            "Amazon DynamoDB",
            "Amazon Polly",
            "Amazon Translate",
            "Amazon SNS",
            "Amazon Nova Reel",
        ],
        "mode": "mock" if s.use_mock_aws else "aws-live",
    }


@app.get("/api/demo", response_model=RecipeResult)
def get_demo() -> RecipeResult:
    """Instant pre-aligned Dadi's Gajar Ka Halwa demo recipe."""
    return get_demo_recipe()


@app.get("/api/recipes", response_model=list[SavedRecipeSummary])
def list_recipes() -> list[SavedRecipeSummary]:
    """List saved recipes from Amazon DynamoDB Recipe Vault (or local mock vault)."""
    return list_vault_recipes(get_settings())


@app.get("/api/recipes/{recipe_id}", response_model=RecipeResult)
def get_recipe(recipe_id: str) -> RecipeResult:
    """Fetch a saved recipe by ID from Amazon DynamoDB."""
    recipe = get_vault_recipe_by_id(recipe_id, get_settings())
    if not recipe:
        raise HTTPException(status_code=404, detail=f"Recipe '{recipe_id}' not found.")
    return recipe


@app.post("/api/upload-url", response_model=UploadUrlResponse)
def get_upload_url(req: UploadUrlRequest) -> UploadUrlResponse:
    """Issue an S3 Presigned PUT URL for direct browser-to-S3 video upload."""
    s = get_settings()
    safe_name = req.filename.replace(" ", "_")
    object_key = f"videos/{uuid.uuid4().hex[:8]}-{safe_name}"
    s3_uri = f"s3://{s.s3_bucket_name}/{object_key}"

    if s.use_mock_aws:
        return UploadUrlResponse(
            upload_url=None,
            s3_uri=s3_uri,
            object_key=object_key,
            mock_mode=True,
        )

    if not s.has_aws_credentials:
        raise HTTPException(
            status_code=400,
            detail="AWS credentials missing in .env. Set AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY or switch USE_MOCK_AWS=true.",
        )

    try:
        url = create_presigned_upload_url(s, object_key=object_key, content_type=req.content_type)
        return UploadUrlResponse(
            upload_url=url,
            s3_uri=s3_uri,
            object_key=object_key,
            mock_mode=False,
        )
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Failed to create S3 upload URL: {exc}") from exc


@app.post("/api/analyze", response_model=RecipeResult)
def analyze_video(req: AnalyzeVideoRequest) -> RecipeResult:
    """Run the Strands Agents + S3 + Transcribe + Rekognition + Bedrock + DynamoDB pipeline."""
    s = get_settings()
    try:
        return run_recipe_alignment_pipeline(req, s)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc


@app.post("/api/analyze/stream")
def analyze_video_stream(req: AnalyzeVideoRequest) -> StreamingResponse:
    """Same pipeline, streamed as NDJSON so the UI can show each stage live.

    Lines are {"type": "trace", "event": ...}, then one {"type": "result", "recipe": ...}
    or {"type": "error", "message": ...}. A long request with streamed progress avoids
    API Gateway's 30 s limit when served from a Lambda Function URL (RESPONSE_STREAM).
    """
    s = get_settings()
    events: queue.Queue[dict | None] = queue.Queue()

    def work() -> None:
        try:
            recipe = run_recipe_alignment_pipeline(
                req, s, on_event=lambda ev: events.put({"type": "trace", "event": ev.model_dump()})
            )
            events.put({"type": "result", "recipe": recipe.model_dump()})
        except Exception as exc:  # surfaced to the user, never swallowed
            events.put({"type": "error", "message": str(exc)})
        finally:
            events.put(None)

    threading.Thread(target=work, daemon=True).start()

    def lines():
        while (item := events.get()) is not None:
            yield json.dumps(item, ensure_ascii=False) + "\n"

    return StreamingResponse(lines(), media_type="application/x-ndjson")


@app.post("/api/translate", response_model=RecipeResult)
def translate_recipe(req: TranslateRecipeRequest) -> RecipeResult:
    """Translate recipe into Hindi, Tamil, Bengali, Marathi, Telugu, or Gujarati via Amazon Translate."""
    s = get_settings()
    try:
        return translate_recipe_pipeline(req, s)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc


@app.post("/api/speak", response_model=SpeakStepResponse)
def speak_step(req: SpeakStepRequest) -> SpeakStepResponse:
    """Synthesize spoken Indian English / Hindi step audio via Amazon Polly + S3."""
    s = get_settings()
    try:
        return speak_step_pipeline(req, s)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc


@app.post("/api/share", response_model=ShareRecipeResponse)
def share_recipe(req: ShareRecipeRequest) -> ShareRecipeResponse:
    """Publish formatted family recipe card & grocery list via Amazon SNS."""
    s = get_settings()
    try:
        return share_recipe_pipeline(req, s)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc


@app.post("/api/ask", response_model=AskKitchenResponse)
def ask_kitchen_assistant(req: AskKitchenRequest) -> AskKitchenResponse:
    """Answer a first-timer's real-time cooking question anchored to the video's visual cues."""
    s = get_settings()
    try:
        return answer_kitchen_question(req, s)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc


@app.post("/api/clips", response_model=ClipJobResponse)
def start_ai_clip(req: GenerateClipRequest) -> ClipJobResponse:
    """Start an Amazon Nova Reel job: a 6-second AI illustration of one recipe step."""
    try:
        return start_clip_job(req, get_settings())
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Nova Reel failed to start: {exc}") from exc


@app.get("/api/clips/status", response_model=ClipJobResponse)
def ai_clip_status(job_id: str, step_number: int, prompt: str = "") -> ClipJobResponse:
    """Poll an Amazon Nova Reel job; returns a presigned MP4 URL once it is ready."""
    try:
        return get_clip_job(job_id, step_number, prompt, get_settings())
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Nova Reel status check failed: {exc}") from exc


@app.post("/api/full-video", response_model=ClipJobResponse)
def start_full_recipe_video(req: FullRecipeRequest) -> ClipJobResponse:
    """Start one Nova Reel multi-shot video of the whole recipe (one 6 s shot per step). Poll /api/clips/status."""
    try:
        return start_full_video_job(req.recipe, get_settings())
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Nova Reel failed to start: {exc}") from exc


@app.post("/api/narration", response_model=NarrationResponse)
def full_recipe_narration(req: FullRecipeRequest) -> NarrationResponse:
    """Narrate the whole recipe into one MP3 with Amazon Polly, saved in S3."""
    try:
        return narrate_recipe(req, get_settings())
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Amazon Polly narration failed: {exc}") from exc
