"""Tool 3 & Formatting Helpers: Align audio commentary with visual actions into recipe JSON."""

from __future__ import annotations

import json
import re
from typing import Any


def format_timestamp_mmss(seconds: float) -> str:
    """Convert seconds into MM:SS format for timeline badges."""
    total = max(0, int(round(seconds)))
    mins, secs = divmod(total, 60)
    return f"{mins:02d}:{secs:02d}"


def extract_json_object(text: str) -> dict[str, Any]:
    """Extract the first valid JSON object from a model response string."""
    stripped = text.strip()
    if stripped.startswith("```"):
        stripped = re.sub(r"^```(?:json)?\s*", "", stripped)
        stripped = re.sub(r"\s*```$", "", stripped)
    try:
        return json.loads(stripped)
    except json.JSONDecodeError:
        match = re.search(r"\{.*\}", stripped, flags=re.DOTALL)
        if match:
            return json.loads(match.group(0))
        raise
