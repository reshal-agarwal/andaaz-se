"""Tests for Amazon Nova Reel AI clip generation (demo mode + prompt building)."""

from unittest.mock import patch

from fastapi.testclient import TestClient

from app.clips import NOVA_REEL_PROMPT_LIMIT, build_clip_prompt, get_clip_job
from app.config import Settings
from app.demo_data import get_demo_recipe
from app.main import app

client = TestClient(app)
MOCK = Settings(use_mock_aws=True)


def _step(**overrides):
    step = get_demo_recipe().steps[0]
    return step.model_copy(update=overrides)


def test_prompt_describes_step_and_fits_nova_limit():
    prompt = build_clip_prompt(_step(), "Gajar ka Halwa")
    assert prompt.startswith("Making Gajar ka Halwa:")
    assert "kadhai" in prompt.lower()
    assert len(prompt) <= NOVA_REEL_PROMPT_LIMIT

    long_prompt = build_clip_prompt(_step(exact_translation="stir " * 300), "Halwa")
    assert len(long_prompt) <= NOVA_REEL_PROMPT_LIMIT


def test_demo_clip_job_starts_then_completes_without_video():
    recipe = get_demo_recipe()
    with patch("app.main.get_settings", return_value=MOCK):
        res = client.post(
            "/api/clips",
            json={"recipe_id": recipe.recipe_id, "dish_name": recipe.dish_name, "step": recipe.steps[0].model_dump()},
        )
    assert res.status_code == 200
    job = res.json()
    assert job["mode"] == "mock" and job["status"] == "in_progress"
    assert job["job_id"].startswith("mock:1:")

    with patch("app.clips.time.time", return_value=10**10):
        done = get_clip_job(job["job_id"], 1, job["prompt"], MOCK)
    assert done.status == "completed"
    assert done.video_url is None
    assert "Demo mode" in (done.message or "")


def test_live_clip_status_maps_completed_job_to_presigned_url():
    live = Settings(use_mock_aws=False, aws_access_key_id="x", aws_secret_access_key="y")
    fake = {"status": "Completed", "s3_uri": "s3://b/ai-clips/r/step-1/abc/output.mp4", "video_url": "https://signed"}
    with patch("app.clips.get_nova_reel_clip", return_value=fake):
        job = get_clip_job("arn:aws:bedrock:us-east-1:1:async-invoke/abc", 1, "p", live)
    assert job.status == "completed"
    assert job.video_url == "https://signed"
    assert job.mode == "aws-live"


def test_full_video_has_one_shot_per_step_and_mock_job():
    from app.clips import build_full_video_shots, start_full_video_job

    recipe = get_demo_recipe()
    shots = build_full_video_shots(recipe)
    assert len(shots) == len(recipe.steps)
    assert all(len(s) <= NOVA_REEL_PROMPT_LIMIT for s in shots)

    job = start_full_video_job(recipe, MOCK)
    assert job.step_number == 0 and job.mode == "mock" and job.status == "in_progress"


def test_full_video_caps_at_20_shots():
    from app.clips import MAX_SHOTS, build_full_video_shots

    recipe = get_demo_recipe()
    many = recipe.model_copy(update={"steps": [recipe.steps[0]] * 25})
    assert len(build_full_video_shots(many)) == MAX_SHOTS


def test_narration_script_and_chunks():
    from app.narration import POLLY_CHUNK_LIMIT, build_narration_script, chunk_paragraphs

    recipe = get_demo_recipe()
    paragraphs = build_narration_script(recipe)
    assert paragraphs[0].startswith(recipe.dish_name)
    assert any(p.startswith("You will need:") for p in paragraphs)
    assert sum(p.startswith("Step ") for p in paragraphs) == len(recipe.steps)

    chunks = chunk_paragraphs(paragraphs + ["word " * 2000])
    assert all(len(c) <= POLLY_CHUNK_LIMIT for c in chunks)
    assert "".join(chunks).replace(" ", "") == "".join(paragraphs + ["word " * 2000]).replace(" ", "")


def test_narration_endpoint_mock_returns_script_without_audio():
    recipe = get_demo_recipe()
    with patch("app.main.get_settings", return_value=MOCK):
        res = client.post("/api/narration", json={"recipe": recipe.model_dump(), "language_code": "en-IN"})
    assert res.status_code == 200
    body = res.json()
    assert body["mode"] == "mock" and body["audio_url"] is None
    assert "Step 1." in body["script"]
