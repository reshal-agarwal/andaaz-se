"""AI cooking illustrations: Amazon Nova Reel text-to-video clips for each recipe step.

The clips are labelled as AI illustrations in the UI. They show a first-timer what a cue such as
"jab tak paani sookh na jaaye" looks like; they never replace Dadi's real footage.
"""

from __future__ import annotations

import re
import time
import zlib

from .aws_clients import get_nova_reel_clip, start_nova_reel_clip, start_nova_reel_multishot
from .config import Settings
from .schemas import AlignedStep, ClipJobResponse, GenerateClipRequest, RecipeResult

MOCK_JOB_PREFIX = "mock:"
MOCK_RENDER_SECONDS = 4
NOVA_REEL_PROMPT_LIMIT = 512
MAX_SHOTS = 20  # Nova Reel multi-shot limit: 20 shots x 6 s = 2 minutes
FULL_VIDEO_STEP = 0  # step_number used for the whole-recipe video

_STYLE = (
    "Realistic close-up cooking video in a warm Indian home kitchen, steel kadhai on a gas stove, "
    "soft daylight from a window, shallow depth of field, slow steady camera."
)


def _clean(text: str) -> str:
    return re.sub(r"\s+", " ", text or "").strip().rstrip(".")


def build_clip_prompt(step: AlignedStep, dish_name: str) -> str:
    """Write a Nova Reel prompt: a scene description (the model prefers captions over commands)."""
    action = _clean(step.exact_translation)
    look = _clean(step.visual_doneness_cue)
    parts = [f"Making {_clean(dish_name)}: {action}."]
    if look:
        parts.append(f"The food looks like this: {look}.")
    parts.append(_STYLE)
    prompt = " ".join(parts)
    if len(prompt) > NOVA_REEL_PROMPT_LIMIT:
        prompt = prompt[: NOVA_REEL_PROMPT_LIMIT - 1].rsplit(" ", 1)[0] + "…"
    return prompt


def build_full_video_shots(recipe: RecipeResult) -> list[str]:
    """One 6-second shot per step, in order. Recipes longer than 20 steps keep the first 20."""
    return [build_clip_prompt(step, recipe.dish_name) for step in recipe.steps[:MAX_SHOTS]]


def _seed_for(recipe_id: str, step_number: int) -> int:
    # Stable seed: the same step re-renders with a consistent look.
    return zlib.crc32(f"{recipe_id}:{step_number}".encode()) % 2_147_483_646


def start_clip_job(req: GenerateClipRequest, settings: Settings) -> ClipJobResponse:
    prompt = build_clip_prompt(req.step, req.dish_name)
    step_number = req.step.step_number

    if settings.use_mock_aws or not settings.has_aws_credentials:
        return ClipJobResponse(
            job_id=f"{MOCK_JOB_PREFIX}{step_number}:{int(time.time())}",
            step_number=step_number,
            status="in_progress",
            prompt=prompt,
            mode="mock",
        )

    safe_recipe = re.sub(r"[^a-zA-Z0-9-]", "-", req.recipe_id)[:40]
    arn = start_nova_reel_clip(
        settings,
        prompt=prompt,
        seed=_seed_for(req.recipe_id, step_number),
        s3_prefix=f"ai-clips/{safe_recipe}/step-{step_number}",
    )
    return ClipJobResponse(
        job_id=arn, step_number=step_number, status="in_progress", prompt=prompt, mode="aws-live"
    )


def start_full_video_job(recipe: RecipeResult, settings: Settings) -> ClipJobResponse:
    """Render the whole recipe as one video: Nova Reel multi-shot, one shot per step."""
    shots = build_full_video_shots(recipe)
    if not shots:
        raise ValueError("This recipe has no steps to turn into a video.")
    summary = " || ".join(shots)

    if settings.use_mock_aws or not settings.has_aws_credentials:
        return ClipJobResponse(
            job_id=f"{MOCK_JOB_PREFIX}{FULL_VIDEO_STEP}:{int(time.time())}",
            step_number=FULL_VIDEO_STEP,
            status="in_progress",
            prompt=summary,
            mode="mock",
        )

    safe_recipe = re.sub(r"[^a-zA-Z0-9-]", "-", recipe.recipe_id)[:40]
    prefix = f"ai-clips/{safe_recipe}/full-recipe"
    seed = _seed_for(recipe.recipe_id, FULL_VIDEO_STEP)
    if len(shots) == 1:  # multi-shot needs at least 2 shots
        arn = start_nova_reel_clip(settings, prompt=shots[0], seed=seed, s3_prefix=prefix)
    else:
        arn = start_nova_reel_multishot(settings, shots=shots, seed=seed, s3_prefix=prefix)
    return ClipJobResponse(
        job_id=arn, step_number=FULL_VIDEO_STEP, status="in_progress", prompt=summary, mode="aws-live"
    )


def get_clip_job(job_id: str, step_number: int, prompt: str, settings: Settings) -> ClipJobResponse:
    if job_id.startswith(MOCK_JOB_PREFIX):
        try:
            started = int(job_id.rsplit(":", 1)[1])
        except (IndexError, ValueError):
            started = 0
        done = time.time() - started >= MOCK_RENDER_SECONDS
        return ClipJobResponse(
            job_id=job_id,
            step_number=step_number,
            status="completed" if done else "in_progress",
            prompt=prompt,
            video_url=None,
            message=(
                "Demo mode: this is the prompt Amazon Nova Reel would receive. "
                "Switch to Live AWS mode to render the real 6-second clip."
                if done
                else None
            ),
            mode="mock",
        )

    job = get_nova_reel_clip(settings, job_id)
    status_map = {"InProgress": "in_progress", "Completed": "completed", "Failed": "failed"}
    return ClipJobResponse(
        job_id=job_id,
        step_number=step_number,
        status=status_map.get(job["status"], "in_progress"),  # type: ignore[arg-type]
        prompt=prompt,
        video_url=job.get("video_url"),
        download_url=job.get("download_url"),
        s3_uri=job.get("s3_uri"),
        message=job.get("message"),
        mode="aws-live",
    )
