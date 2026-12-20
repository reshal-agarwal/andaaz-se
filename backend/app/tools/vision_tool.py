"""Tool 2: Amazon Bedrock multimodal visual analysis for gestures and ingredient state."""

from __future__ import annotations

import base64
import json
from typing import Any

try:
    from strands import tool
except ImportError:
    def tool(fn):  # type: ignore[misc]
        return fn

from ..aws_clients import converse_bedrock_multimodal
from ..config import get_settings


def decode_base64_frames(frames_base64: list[str]) -> list[bytes]:
    """Decode browser-captured JPEG data URLs or raw base64 strings into raw JPEG bytes."""
    decoded: list[bytes] = []
    for item in frames_base64[:12]:
        raw = item.split(",", 1)[1] if "," in item else item
        try:
            decoded.append(base64.b64decode(raw))
        except Exception:
            continue
    return decoded


@tool
def analyze_cooking_visuals_tool(
    video_s3_uri: str | None,
    transcript_segments_json: str,
    vague_cues_json: str,
) -> dict[str, Any]:
    """
    Inspect the cooking video in S3 (using Amazon Bedrock Nova Pro native video input)
    to observe unspoken hand gestures, utensil sizes, pour durations, and visual doneness
    around each timestamped vague phrase.

    Args:
        video_s3_uri: S3 URI of the cooking video, or None if using uploaded frames.
        transcript_segments_json: JSON list of timestamped spoken segments.
        vague_cues_json: JSON list of flagged 'andaaz' cues and their time windows.
    """
    settings = get_settings()

    system_prompt = (
        "You are an expert Indian culinary vision analyst. Watch the video carefully and "
        "describe ONLY what physically happens on screen at each timestamp window: spoon/katori/hand "
        "measurements, ingredient color/texture/moisture changes, and flame/smoke cues."
    )
    prompt = (
        "Here are the timestamped spoken segments and the vague Hinglish cues flagged from audio.\n"
        f"SEGMENTS:\n{transcript_segments_json}\n\n"
        f"FLAGGED_VAGUE_CUES:\n{vague_cues_json}\n\n"
        "For each segment or flagged cue, return a valid JSON object with a single key "
        "'visual_observations' containing a list of objects: "
        "{timestamp_sec, cue_phrase, hand_action_and_utensil, estimated_exact_quantity, "
        "visual_state_of_food, beginner_mistake_to_avoid}. Return ONLY JSON."
    )

    raw_response = converse_bedrock_multimodal(
        settings=settings,
        prompt_text=prompt,
        video_s3_uri=video_s3_uri,
        system_prompt=system_prompt,
        max_tokens=2200,
    )

    try:
        cleaned = raw_response.strip().removeprefix("```json").removeprefix("```").removesuffix("```").strip()
        return json.loads(cleaned)
    except json.JSONDecodeError:
        return {"visual_observations": [], "raw_analysis": raw_response}
