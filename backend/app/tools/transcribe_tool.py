"""Tool 1: Amazon Transcribe Hinglish word-level timestamping & vague-phrase detection."""

from __future__ import annotations

import re
import uuid
from typing import Any

try:
    from strands import tool
except ImportError:  # Allows unit testing pure helpers without strands installed
    def tool(fn):  # type: ignore[misc]
        return fn

from ..aws_clients import infer_video_format_from_uri, start_and_wait_transcribe
from ..config import get_settings
from ..schemas import VaguePhraseMatch

# Common Hinglish & Indian kitchen "andaaz" expressions that hide unspoken gestures or visual cues
VAGUE_CUE_PATTERNS: list[tuple[str, str]] = [
    (r"\bthod[aei]\s*s[aei]?\b", "quantity"),
    (r"\bandaa[zj]\s*se\b", "quantity"),
    (r"\bswad\s*anusar\b", "quantity"),
    (r"\bek\s*chutki\b|\bchutki\s*bhar\b", "quantity"),
    (r"\bek\s*mutthi\b|\bmutthi\s*bhar\b", "quantity"),
    (r"\bcham+ach\b", "quantity"),
    (r"\bdoob\s*jay[ea]\b|\bdoobne\s*tak\b", "quantity"),
    (r"\bz[ay]+da\s*mat\b|\bhalka\s*sa\b", "quantity"),
    (r"\bpaani\s*sookh\w*\b|\bsookh\s*na\s*jaay[ea]\b|\bsookh\s*ke\b", "visual_doneness"),
    (r"\brang\b.*\b(laal|kesariya|sunehra|golden|bhoora)\b", "visual_doneness"),
    (r"\bmawa\s*jais[ae]\b|\bkhoya\s*jais[ae]\b", "visual_doneness"),
    (r"\bghee\s*chhod\w*\b|\btel\s*chhod\w*\b", "visual_doneness"),
    (r"\bjab\s*tak\b|\bchamak\b", "timing"),
    (r"\btez\s*aanch\b|\bdheemi\s*aanch\b|\bmadhyam\b", "heat_level"),
    (r"\bbhoon\w*\b|\bbhun\w*\b", "technique"),
    (r"\ba\s*little\s*bit\b|\bsome\b|\bas\s*needed\b|\buntil\s*done\b|\bto\s*taste\b", "quantity"),
]


def parse_transcribe_items_to_segments(
    transcribe_json: dict[str, Any], max_gap_sec: float = 1.6, max_segment_sec: float = 18.0
) -> list[dict[str, Any]]:
    """Group Amazon Transcribe word-level items into timestamped spoken segments."""
    items = transcribe_json.get("results", {}).get("items", [])
    segments: list[dict[str, Any]] = []
    current_words: list[str] = []
    seg_start: float | None = None
    seg_end: float = 0.0

    for item in items:
        item_type = item.get("type")
        alts = item.get("alternatives", [])
        token = alts[0].get("content", "") if alts else ""
        if not token:
            continue

        if item_type == "punctuation":
            if current_words:
                current_words[-1] = f"{current_words[-1]}{token}"
            if token in {".", "?", "!", "।"} and seg_start is not None:
                segments.append(
                    {
                        "start_sec": round(seg_start, 2),
                        "end_sec": round(seg_end, 2),
                        "text": " ".join(current_words).strip(),
                    }
                )
                current_words = []
                seg_start = None
            continue

        start_t = float(item.get("start_time", seg_end))
        end_t = float(item.get("end_time", start_t + 0.3))

        if seg_start is not None and (
            (start_t - seg_end > max_gap_sec) or (end_t - seg_start > max_segment_sec)
        ):
            segments.append(
                {
                    "start_sec": round(seg_start, 2),
                    "end_sec": round(seg_end, 2),
                    "text": " ".join(current_words).strip(),
                }
            )
            current_words = []
            seg_start = None

        if seg_start is None:
            seg_start = start_t
        seg_end = end_t
        current_words.append(token)

    if current_words and seg_start is not None:
        segments.append(
            {
                "start_sec": round(seg_start, 2),
                "end_sec": round(seg_end, 2),
                "text": " ".join(current_words).strip(),
            }
        )

    return segments


def detect_vague_andaaz_cues(
    segments: list[dict[str, Any]], pad_before_sec: float = 2.0, pad_after_sec: float = 4.0
) -> list[VaguePhraseMatch]:
    """Scan timestamped spoken segments for 'andaaz' cues requiring visual verification."""
    matches: list[VaguePhraseMatch] = []
    seen_keys: set[tuple[str, float]] = set()

    for seg in segments:
        text = seg["text"]
        start_sec = float(seg["start_sec"])
        end_sec = float(seg["end_sec"])
        for pattern, category in VAGUE_CUE_PATTERNS:
            for found in re.finditer(pattern, text, flags=re.IGNORECASE):
                phrase = found.group(0).strip()
                key = (phrase.lower(), round(start_sec, 1))
                if key in seen_keys:
                    continue
                seen_keys.add(key)
                matches.append(
                    VaguePhraseMatch(
                        phrase=phrase,
                        category=category,  # type: ignore[arg-type]
                        start_sec=start_sec,
                        end_sec=end_sec,
                        utterance=text,
                        window_start_sec=max(0.0, round(start_sec - pad_before_sec, 2)),
                        window_end_sec=round(end_sec + pad_after_sec, 2),
                    )
                )
    return matches


@tool
def transcribe_cooking_video_tool(video_s3_uri: str) -> dict[str, Any]:
    """
    Transcribe a Hinglish/English cooking video stored in Amazon S3 using Amazon Transcribe
    with word-level timestamps, then flag vague 'andaaz' phrases that need visual alignment.

    Args:
        video_s3_uri: S3 URI of the uploaded cooking video (e.g. s3://bucket/videos/halwa.mp4)
    """
    settings = get_settings()
    job_name = f"andaaz-se-{uuid.uuid4().hex[:10]}"
    media_format = infer_video_format_from_uri(video_s3_uri)

    transcribe_json = start_and_wait_transcribe(
        settings=settings,
        video_s3_uri=video_s3_uri,
        job_name=job_name,
        media_format=media_format,
    )
    segments = parse_transcribe_items_to_segments(transcribe_json)
    vague_cues = detect_vague_andaaz_cues(segments)
    full_transcript = " ".join(seg["text"] for seg in segments)

    return {
        "job_name": job_name,
        "full_transcript": full_transcript,
        "segments": segments,
        "vague_cues": [c.model_dump() for c in vague_cues],
    }
