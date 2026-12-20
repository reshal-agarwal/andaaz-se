"""Whole-recipe narration: one MP3 (Amazon Polly) covering ingredients and every step."""

from __future__ import annotations

import re
import time

from .aws_clients import presign_s3_get, synthesize_long_speech_polly
from .config import Settings
from .schemas import FullRecipeRequest, NarrationResponse, RecipeResult

POLLY_CHUNK_LIMIT = 2800  # synthesize_speech accepts 3,000 billed characters per call


def _sentence(text: str) -> str:
    text = re.sub(r"\s+", " ", text or "").strip()
    return text if not text or text[-1] in ".!?।" else f"{text}."


def build_narration_script(recipe: RecipeResult, hindi: bool = False) -> list[str]:
    """Return the script as paragraphs: intro, ingredients, then one paragraph per step."""
    if hindi:
        intro = f"{recipe.dish_name}. {len(recipe.steps)} स्टेप, लगभग {recipe.total_time_minutes} मिनट।"
        ing_head, step_word, ready, careful = "सामग्री:", "स्टेप", "तैयार है जब:", "ध्यान दें:"
    else:
        intro = (
            f"{recipe.dish_name}. {recipe.servings} servings, about {recipe.total_time_minutes} minutes, "
            f"in {len(recipe.steps)} steps."
        )
        ing_head, step_word, ready, careful = "You will need:", "Step", "It is ready when", "Careful:"

    paragraphs = [intro]
    if recipe.ingredients:
        items = "; ".join(f"{i.name}, {i.exact_quantity}" for i in recipe.ingredients)
        paragraphs.append(f"{ing_head} {_sentence(items)}")
    for step in recipe.steps:
        parts = [f"{step_word} {step.step_number}.", _sentence(step.exact_translation)]
        if step.visual_doneness_cue:
            parts.append(f"{ready} {_sentence(step.visual_doneness_cue)}")
        if step.beginner_warning:
            parts.append(f"{careful} {_sentence(step.beginner_warning)}")
        paragraphs.append(" ".join(parts))
    return paragraphs


def chunk_paragraphs(paragraphs: list[str], limit: int = POLLY_CHUNK_LIMIT) -> list[str]:
    """Pack paragraphs into Polly-sized chunks without splitting a paragraph unless it is itself too long."""
    chunks: list[str] = []
    current = ""
    for para in paragraphs:
        pieces = [para]
        if len(para) > limit:  # split an oversized paragraph at sentence ends, then hard-wrap
            pieces = []
            for sent in re.split(r"(?<=[.!?।])\s+", para):
                while len(sent) > limit:
                    pieces.append(sent[:limit])
                    sent = sent[limit:]
                pieces.append(sent)
        for piece in pieces:
            candidate = f"{current} {piece}".strip()
            if len(candidate) <= limit:
                current = candidate
            else:
                if current:
                    chunks.append(current)
                current = piece
    if current:
        chunks.append(current)
    return chunks


def narrate_recipe(req: FullRecipeRequest, settings: Settings) -> NarrationResponse:
    hindi = req.language_code == "hi-IN"
    paragraphs = build_narration_script(req.recipe, hindi=hindi)
    script = "\n\n".join(paragraphs)

    if settings.use_mock_aws or not settings.has_aws_credentials:
        return NarrationResponse(mode="mock", script=script, characters=len(script), voice_id="Browser-Speech-Fallback")

    safe_recipe = re.sub(r"[^a-zA-Z0-9-]", "-", req.recipe.recipe_id)[:40]
    key = f"audio/{safe_recipe}-full-{'hi' if hindi else 'en'}-{int(time.time())}.mp3"
    s3_uri, voice_id = synthesize_long_speech_polly(settings, chunk_paragraphs(paragraphs), req.language_code, key)
    filename = re.sub(r"[^a-zA-Z0-9]+", "-", req.recipe.dish_name).strip("-").lower() or "recipe"
    return NarrationResponse(
        mode="aws-live",
        script=script,
        characters=len(script),
        voice_id=voice_id,
        audio_url=presign_s3_get(settings, s3_uri),
        download_url=presign_s3_get(settings, s3_uri, download_name=f"{filename}-audio.mp3"),
        s3_uri=s3_uri,
    )
