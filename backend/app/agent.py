"""Strands Agents orchestrator & multi-AWS pipeline for Andaaz Se."""

from __future__ import annotations

import json
import logging
import time
import uuid
from datetime import datetime, timezone
from typing import Any, Callable

from .aws_clients import (
    converse_bedrock_multimodal,
    detect_frame_objects_rekognition,
    get_boto_session,
    get_recipe_dynamodb,
    list_recipes_dynamodb,
    publish_recipe_sns,
    save_recipe_dynamodb,
    synthesize_speech_polly,
    translate_text_aws,
    upload_bytes_to_s3,
)
from .config import Settings
from .andaaz_lookup import Conversion, convert_phrase
from .demo_data import get_demo_recipe
from .schemas import (
    AgentTraceEvent,
    AlignedStep,
    AnalyzeVideoRequest,
    AskKitchenRequest,
    AskKitchenResponse,
    IngredientItem,
    RecipeResult,
    SavedRecipeSummary,
    ShareRecipeRequest,
    ShareRecipeResponse,
    SpeakStepRequest,
    SpeakStepResponse,
    TranslateRecipeRequest,
)
from .tools.aligner_tool import extract_json_object, format_timestamp_mmss
from .tools.transcribe_tool import (
    detect_vague_andaaz_cues,
    transcribe_cooking_video_tool,
)
from .tools.vision_tool import analyze_cooking_visuals_tool, decode_base64_frames

logger = logging.getLogger(__name__)

TraceCallback = Callable[[AgentTraceEvent], None]


class _TraceLog(list):  # type: ignore[type-arg]
    """A trace list that also streams every appended event to the caller (for live progress)."""

    def __init__(self, on_event: TraceCallback | None = None) -> None:
        super().__init__()
        self._on_event = on_event

    def append(self, event: AgentTraceEvent) -> None:  # type: ignore[override]
        super().append(event)
        self.emit(event)

    def emit(self, event: AgentTraceEvent) -> None:
        if self._on_event:
            self._on_event(event)

    def running(self, step: str, service: str, summary: str) -> None:
        """Announce a slow stage before it starts; not stored in the final trace."""
        self.emit(AgentTraceEvent(step=step, service=service, status="running", duration_ms=0, summary=summary))


# In-memory fallback vault when USE_MOCK_AWS=true (mirrors Amazon DynamoDB)
_MOCK_RECIPE_VAULT: dict[str, tuple[str, RecipeResult]] = {}

RECIPE_ALIGNMENT_PROMPT = """
You are 'Andaaz Se', an expert Indian home-cooking translator built with Strands Agents on AWS.
Your job is to turn a grandmother's (Dadi's) informal, Hinglish running commentary AND visual video frames/actions
into a foolproof recipe for a complete first-timer.

CRITICAL RULES:
1. Never leave vague quantities like "thoda sa", "andaaz se", or "ek chutki" untranslated. Use the visual actions (spoon/katori pours, pinches, pan coverage) to convert every vague cue into exact tablespoons, cups, grams, or milliliters.
2. Preserve the critical visual checkpoints (e.g., how the carrots look before milk goes in, moisture evaporation, ghee separation at the pan edges).
3. Be honest about evidence: use measure_basis "seen_in_video" only when you actually watched the pour,
   pinch or food state, and set evidence_sec to that moment; "heard" if Dadi said a number; otherwise "estimated".
4. Output ONLY valid JSON matching this exact schema:
{
  "dish_name": "string",
  "subtitle": "string",
  "servings": 4,
  "total_time_minutes": 40,
  "ingredients": [
    {
      "name": "string",
      "dadi_phrase": "string",
      "exact_quantity": "string",
      "metric_grams_or_ml": "string",
      "prep_note": "string"
    }
  ],
  "steps": [
    {
      "step_number": 1,
      "title": "string",
      "start_sec": 0.0,
      "end_sec": 15.0,
      "what_dadi_said": "string",
      "vague_cue_detected": "string or null",
      "what_dadi_did_visually": "string",
      "exact_translation": "string",
      "visual_doneness_cue": "string",
      "beginner_warning": "string or null",
      "heat_level": "Low | Medium-Low | Medium | Medium-High | High",
      "estimated_duration_min": 5,
      "measure_basis": "seen_in_video | heard | estimated",
      "evidence_sec": 12.5
    }
  ]
}
"""


def _store_recipe_in_vault(recipe: RecipeResult, settings: Settings) -> tuple[bool, str]:
    """Persist recipe to Amazon DynamoDB in live mode, or in-memory vault in mock mode."""
    if settings.use_mock_aws or not settings.has_aws_credentials:
        _MOCK_RECIPE_VAULT[recipe.recipe_id] = (datetime.now(timezone.utc).isoformat(), recipe)
        return False, "Saved to local Recipe Vault (Mock DynamoDB)."

    try:
        save_recipe_dynamodb(settings, recipe.model_dump())
        return True, f"Persisted recipe '{recipe.recipe_id}' to Amazon DynamoDB table '{settings.dynamodb_table_name}'."
    except Exception as exc:
        _MOCK_RECIPE_VAULT[recipe.recipe_id] = (datetime.now(timezone.utc).isoformat(), recipe)
        return False, f"DynamoDB save skipped ({exc}); cached locally."


def list_vault_recipes(settings: Settings) -> list[SavedRecipeSummary]:
    """List saved recipes from DynamoDB (live) or local vault (mock)."""
    if not settings.use_mock_aws and settings.has_aws_credentials:
        try:
            items = list_recipes_dynamodb(settings)
            return [
                SavedRecipeSummary(
                    recipe_id=it["recipe_id"],
                    dish_name=it.get("dish_name", "Dadi's Recipe"),
                    subtitle=it.get("subtitle", ""),
                    vague_cues_resolved=int(it.get("vague_cues_resolved", 0)),
                    total_time_minutes=int(it.get("total_time_minutes", 30)),
                    mode=it.get("mode", "aws-live"),
                    created_at=it.get("created_at", ""),
                )
                for it in items
            ]
        except Exception:
            pass

    if "demo-dadi-gajar-halwa" not in _MOCK_RECIPE_VAULT:
        demo = get_demo_recipe()
        _MOCK_RECIPE_VAULT[demo.recipe_id] = (datetime.now(timezone.utc).isoformat(), demo)

    summaries = [
        SavedRecipeSummary(
            recipe_id=rec.recipe_id,
            dish_name=rec.dish_name,
            subtitle=rec.subtitle,
            vague_cues_resolved=rec.vague_cues_resolved,
            total_time_minutes=rec.total_time_minutes,
            mode=rec.mode,
            created_at=created_at,
        )
        for created_at, rec in _MOCK_RECIPE_VAULT.values()
    ]
    summaries.sort(key=lambda s: s.created_at, reverse=True)
    return summaries


def get_vault_recipe_by_id(recipe_id: str, settings: Settings) -> RecipeResult | None:
    if not settings.use_mock_aws and settings.has_aws_credentials:
        try:
            raw = get_recipe_dynamodb(settings, recipe_id)
            if raw:
                return RecipeResult(**raw)
        except Exception:
            pass

    if recipe_id == "demo-dadi-gajar-halwa" and recipe_id not in _MOCK_RECIPE_VAULT:
        return get_demo_recipe()
    entry = _MOCK_RECIPE_VAULT.get(recipe_id)
    return entry[1] if entry else None


def _float_or_none(value: Any) -> float | None:
    try:
        return float(value) if value is not None else None
    except (TypeError, ValueError):
        return None


def _build_recipe_from_llm_json(
    parsed: dict[str, Any],
    *,
    recipe_id: str,
    mode: str,
    video_s3_uri: str | None,
    raw_transcript: str,
    vague_cues_count: int,
    detected_visual_objects: list[str],
    aws_services_used: list[str],
    agent_trace: list[AgentTraceEvent],
) -> RecipeResult:
    ingredients = [IngredientItem(**item) for item in parsed.get("ingredients", [])]
    steps: list[AlignedStep] = []
    for idx, step_raw in enumerate(parsed.get("steps", []), start=1):
        start_s = float(step_raw.get("start_sec", (idx - 1) * 15.0))
        end_s = float(step_raw.get("end_sec", start_s + 15.0))
        basis = step_raw.get("measure_basis")
        heat = step_raw.get("heat_level", "Medium")
        if heat not in {"Low", "Medium-Low", "Medium", "Medium-High", "High"}:
            heat = "Medium"
        steps.append(
            AlignedStep(
                step_number=int(step_raw.get("step_number", idx)),
                title=step_raw.get("title", f"Step {idx}"),
                start_sec=start_s,
                end_sec=end_s,
                timestamp_label=f"{format_timestamp_mmss(start_s)} – {format_timestamp_mmss(end_s)}",
                what_dadi_said=step_raw.get("what_dadi_said", ""),
                vague_cue_detected=step_raw.get("vague_cue_detected"),
                what_dadi_did_visually=step_raw.get("what_dadi_did_visually", ""),
                exact_translation=step_raw.get("exact_translation", ""),
                visual_doneness_cue=step_raw.get("visual_doneness_cue", ""),
                beginner_warning=step_raw.get("beginner_warning"),
                heat_level=heat,  # type: ignore[arg-type]
                estimated_duration_min=int(step_raw.get("estimated_duration_min", 5)),
                measure_basis=basis if basis in {"seen_in_video", "heard"} else "estimated",  # type: ignore[arg-type]
                evidence_sec=_float_or_none(step_raw.get("evidence_sec")),
            )
        )

    return RecipeResult(
        recipe_id=recipe_id,
        dish_name=parsed.get("dish_name", "Dadi's Home Recipe"),
        subtitle=parsed.get("subtitle", "Audio-visual aligned recipe"),
        servings=int(parsed.get("servings", 4)),
        total_time_minutes=int(parsed.get("total_time_minutes", sum(s.estimated_duration_min for s in steps) or 30)),
        mode=mode,  # type: ignore[arg-type]
        video_s3_uri=video_s3_uri,
        raw_transcript=raw_transcript,
        vague_cues_resolved=max(vague_cues_count, sum(1 for s in steps if s.vague_cue_detected)),
        detected_visual_objects=detected_visual_objects,
        aws_services_used=aws_services_used,
        ingredients=ingredients,
        steps=steps,
        agent_trace=agent_trace,
    )


def _mock_custom_transcript_recipe(req: AnalyzeVideoRequest, settings: Settings) -> RecipeResult:
    """When in mock mode with custom text/frames, run real vague-phrase detection + return structured result."""
    if req.use_demo or not req.custom_transcript:
        demo = get_demo_recipe()
        _store_recipe_in_vault(demo, settings)
        return demo

    lines = [ln.strip() for ln in req.custom_transcript.splitlines() if ln.strip()]
    segments = [
        {"start_sec": float(i * 15), "end_sec": float((i + 1) * 15), "text": line}
        for i, line in enumerate(lines)
    ]
    recipe = _recipe_from_words(req, segments, req.custom_transcript)
    _store_recipe_in_vault(recipe, settings)
    return recipe


def _convert_segment(text: str, phrases: list[str]) -> list[Conversion]:
    """Convert a line's vague phrases, keeping one amount per ingredient so they can't contradict."""
    kept: list[Conversion] = []
    measured: set[str] = set()
    for phrase in phrases:
        for cv in convert_phrase(phrase, text):
            if cv.exact_quantity and cv.ingredient:
                if cv.ingredient in measured:
                    cv.exact_quantity = None
                measured.add(cv.ingredient)
            kept.append(cv)
    return kept


def _recipe_from_words(
    req: AnalyzeVideoRequest, segments: list[dict[str, Any]], raw_transcript: str
) -> RecipeResult:
    """Build a recipe from Dadi's words alone, using standard kitchen measures (no AI model)."""
    vague_cues = detect_vague_andaaz_cues(segments)
    visual_note = (
        "The video couldn't be checked: converted from her words only."
        if req.video_s3_uri
        else "No video yet: converted from her words only."
    )

    steps: list[AlignedStep] = []
    ingredients: list[IngredientItem] = []
    seen_ingredients: set[str] = set()
    for idx, seg in enumerate(segments, start=1):
        seg_cues = [c for c in vague_cues if c.start_sec == seg["start_sec"]]
        convs = _convert_segment(seg["text"], [c.phrase for c in seg_cues])
        qty_lines = [
            f"{cv.ingredient or 'Use'}: {cv.exact_quantity} ({cv.metric}) for \"{cv.cue}\""
            for cv in convs
            if cv.exact_quantity
        ]
        doneness = next((cv.doneness_cue for cv in convs if cv.doneness_cue), None)
        heat = next((cv.heat_level for cv in convs if cv.heat_level), "Medium")
        for cv in convs:
            if cv.ingredient and cv.exact_quantity and cv.ingredient not in seen_ingredients:
                seen_ingredients.add(cv.ingredient)
                ingredients.append(
                    IngredientItem(
                        name=cv.ingredient,
                        dadi_phrase=cv.cue,
                        exact_quantity=cv.exact_quantity,
                        metric_grams_or_ml=cv.metric or "",
                        prep_note="Standard home-kitchen conversion; a video lets the agent check Dadi's actual pour.",
                    )
                )
        words = seg["text"].rstrip("।.!? ").split()
        title = " ".join(words[:6]) + ("…" if len(words) > 6 else "")
        steps.append(
            AlignedStep(
                step_number=idx,
                title=title[:1].upper() + title[1:],
                start_sec=seg["start_sec"],
                end_sec=seg["end_sec"],
                timestamp_label=f"{format_timestamp_mmss(seg['start_sec'])} – {format_timestamp_mmss(seg['end_sec'])}",
                what_dadi_said=seg["text"],
                vague_cue_detected=", ".join(c.phrase for c in seg_cues) or None,
                what_dadi_did_visually=visual_note,
                exact_translation="; ".join(qty_lines) or seg["text"],
                visual_doneness_cue=doneness or "Move on once this addition is fully mixed in.",
                beginner_warning=(
                    "Stir constantly and scrape the bottom; this stage catches easily." if doneness else None
                ),
                heat_level=heat,  # type: ignore[arg-type]
                estimated_duration_min=8 if doneness else 3,
            )
        )

    return RecipeResult(
        recipe_id=f"custom-{uuid.uuid4().hex[:8]}",
        dish_name=req.dish_hint or "Dadi's Home Recipe",
        subtitle=(
            "Converted from Dadi's words with standard kitchen measures. The video couldn't be checked this time."
            if req.video_s3_uri
            else "Converted from Dadi's words with standard kitchen measures. Add a video to check them against her pours."
        ),
        servings=4,
        total_time_minutes=max(10, sum(st.estimated_duration_min for st in steps)),
        mode="mock",
        video_s3_uri=req.video_s3_uri,
        raw_transcript=raw_transcript,
        vague_cues_resolved=len(vague_cues),
        detected_visual_objects=[],
        aws_services_used=["Offline andaaz converter (sample mode)"],
        ingredients=ingredients,
        steps=steps,
        agent_trace=[
            AgentTraceEvent(
                step="1. Transcript Cue Detection",
                service="Andaaz Cue Detector (Local)",
                status="mocked",
                duration_ms=45,
                summary=f"Parsed {len(segments)} spoken segments and flagged {len(vague_cues)} vague cues.",
            ),
            AgentTraceEvent(
                step="2. Phrase → Measurement Conversion",
                service="Offline andaaz converter",
                status="mocked",
                duration_ms=5,
                summary=(
                    f"Converted cues into {len(ingredients)} measured ingredients from standard kitchen measures. "
                    "With AWS on, the Strands agent checks them against the video."
                ),
            ),
        ],
    )


def run_recipe_alignment_pipeline(
    req: AnalyzeVideoRequest, settings: Settings, on_event: TraceCallback | None = None
) -> RecipeResult:
    """
    Execute the full Andaaz Se multi-AWS pipeline:
    1. Amazon S3 (video + uploaded keyframes)
    2. Amazon Transcribe (hi-IN + en-IN word-level timestamps)
    3. Amazon Rekognition (utensil/ingredient label detection on keyframes)
    4. Strands Agents + Amazon Bedrock Nova Pro (audio-visual cue alignment)
    5. Amazon DynamoDB (persistent Family Recipe Vault)
    """
    if settings.use_mock_aws or req.use_demo:
        result = _mock_custom_transcript_recipe(req, settings)
        for ev in result.agent_trace:
            if on_event:
                on_event(ev)
        return result

    if not settings.has_aws_credentials:
        raise RuntimeError(
            "USE_MOCK_AWS is false, but AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY are empty in .env."
        )

    trace = _TraceLog(on_event)
    services_used: list[str] = ["Amazon S3"]
    frames_bytes = decode_base64_frames(req.captured_frames_base64)
    recipe_id = f"aws-{uuid.uuid4().hex[:8]}"

    # Stage frames in S3 if provided
    if frames_bytes:
        t_frame = time.perf_counter()
        for idx, fb in enumerate(frames_bytes[:6]):
            upload_bytes_to_s3(settings, f"frames/{recipe_id}/frame_{idx}.jpg", fb, "image/jpeg")
        trace.append(
            AgentTraceEvent(
                step="1. Media & Keyframes in S3",
                service="Amazon S3",
                status="completed",
                duration_ms=int((time.perf_counter() - t_frame) * 1000),
                summary=f"Stored {min(len(frames_bytes), 6)} extracted cooking keyframes in S3 bucket '{settings.s3_bucket_name}'.",
            )
        )

    # Step 2: Amazon Transcribe (Hinglish) or provided transcript
    t0 = time.perf_counter()
    if req.custom_transcript and not req.video_s3_uri:
        segments = [
            {"start_sec": float(i * 15), "end_sec": float((i + 1) * 15), "text": ln.strip()}
            for i, ln in enumerate(req.custom_transcript.splitlines())
            if ln.strip()
        ]
        raw_transcript = req.custom_transcript
        vague_cues = [c.model_dump() for c in detect_vague_andaaz_cues(segments)]
        trace.append(
            AgentTraceEvent(
                step="2. Transcript Analysis",
                service="Local Transcript + Andaaz Detector",
                status="completed",
                duration_ms=int((time.perf_counter() - t0) * 1000),
                summary=f"Detected {len(vague_cues)} vague Hinglish cues in provided commentary.",
            )
        )
    else:
        if not req.video_s3_uri:
            raise ValueError("video_s3_uri is required for live AWS Transcribe pipeline.")
        trace.running(
            "2. Hinglish Speech-to-Text", "Amazon Transcribe (hi-IN + en-IN)", "Listening to Dadi's commentary…"
        )
        try:
            transcribe_out = transcribe_cooking_video_tool(req.video_s3_uri)
        except Exception as exc:
            logger.exception("Amazon Transcribe failed")
            raise RuntimeError(
                "We couldn't listen to this video right now. Please use \"Type her words\" to make the recipe instead."
            ) from exc
        segments = transcribe_out["segments"]
        raw_transcript = transcribe_out["full_transcript"]
        vague_cues = transcribe_out["vague_cues"]
        services_used.append("Amazon Transcribe")
        trace.append(
            AgentTraceEvent(
                step="2. Hinglish Speech-to-Text",
                service="Amazon Transcribe (hi-IN + en-IN)",
                status="completed",
                duration_ms=int((time.perf_counter() - t0) * 1000),
                summary=f"Transcribed {len(segments)} segments; flagged {len(vague_cues)} 'andaaz' cues.",
            )
        )

    # Step 3: Amazon Rekognition visual utensil & ingredient grounding
    detected_objects: list[str] = []
    if frames_bytes:
        t_rek = time.perf_counter()
        try:
            detected_objects = detect_frame_objects_rekognition(settings, frames_bytes)
            services_used.append("Amazon Rekognition")
            trace.append(
                AgentTraceEvent(
                    step="3. Visual Utensil & Food Detection",
                    service="Amazon Rekognition",
                    status="completed",
                    duration_ms=int((time.perf_counter() - t_rek) * 1000),
                    summary=f"Detected visual labels: {', '.join(detected_objects[:8]) or 'cooking scene'}.",
                )
            )
        except Exception as exc:
            trace.append(
                AgentTraceEvent(
                    step="3. Visual Utensil & Food Detection",
                    service="Amazon Rekognition",
                    status="error",
                    duration_ms=int((time.perf_counter() - t_rek) * 1000),
                    summary=f"Rekognition skipped ({exc}); continuing with Bedrock vision.",
                )
            )

    # Step 4: Strands Agent + Amazon Bedrock Nova Pro alignment
    step4 = "4. Multimodal Agent Alignment"
    trace.running(
        step4,
        f"Strands Agents + Bedrock ({settings.bedrock_model_id})",
        f"Watching the video around {len(vague_cues)} vague cues to measure what Dadi actually did…",
    )
    t1 = time.perf_counter()
    used_strands = False
    try:
        from strands import Agent
        from strands.models.bedrock import BedrockModel

        from .agent_hooks import ToolTraceHook

        if req.video_s3_uri:
            model = BedrockModel(model_id=settings.bedrock_model_id, boto_session=get_boto_session(settings))
            tool_hook = ToolTraceHook(trace)
            strands_agent = Agent(
                model=model,
                tools=[analyze_cooking_visuals_tool],
                hooks=[tool_hook],
                callback_handler=None,
                system_prompt=(
                    "You are a multimodal culinary video analyst. Always call "
                    "analyze_cooking_visuals_tool to inspect the S3 video before producing final JSON."
                ),
            )
            agent_prompt = (
                f"Dish hint: {req.dish_hint}\n"
                f"Video S3 URI: {req.video_s3_uri}\n"
                f"Rekognition detected objects: {json.dumps(detected_objects)}\n"
                f"Timestamped segments: {json.dumps(segments, ensure_ascii=False)}\n"
                f"Flagged vague cues: {json.dumps(vague_cues, ensure_ascii=False)}\n\n"
                "First call analyze_cooking_visuals_tool with the video_s3_uri, segments, and vague cues. "
                "Then synthesize everything into the final recipe JSON.\n"
                + RECIPE_ALIGNMENT_PROMPT
            )
            agent_resp = str(strands_agent(agent_prompt))
            parsed_recipe = extract_json_object(agent_resp)
            used_strands = True
            services_used.extend(["Strands Agents", f"Amazon Bedrock ({settings.bedrock_model_id})"])
            trace.append(
                AgentTraceEvent(
                    step=step4,
                    service=f"Strands Agents + Bedrock ({settings.bedrock_model_id})",
                    status="completed",
                    duration_ms=int((time.perf_counter() - t1) * 1000),
                    summary=(
                        f"Agent made {tool_hook.calls} tool call(s), then aligned the Hinglish audio with "
                        f"what it saw into {len(parsed_recipe.get('steps', []))} measured steps."
                    ),
                )
            )
    except Exception as exc:
        used_strands = False
        trace.append(
            AgentTraceEvent(
                step="4a. Strands Agent",
                service="Strands Agents",
                status="error",
                duration_ms=int((time.perf_counter() - t1) * 1000),
                summary=f"Agent run failed ({type(exc).__name__}: {str(exc)[:160]}); falling back to one Bedrock call.",
            )
        )

    if not used_strands:
        t2 = time.perf_counter()
        prompt = (
            f"Dish hint: {req.dish_hint}\n"
            f"Rekognition Detected Visual Objects: {json.dumps(detected_objects)}\n"
            f"Timestamped Transcript Segments:\n{json.dumps(segments, ensure_ascii=False)}\n\n"
            f"Flagged Vague Hinglish Cues:\n{json.dumps(vague_cues, ensure_ascii=False)}\n\n"
            + RECIPE_ALIGNMENT_PROMPT
        )
        try:
            llm_text = converse_bedrock_multimodal(
                settings=settings,
                prompt_text=prompt,
                video_s3_uri=req.video_s3_uri,
                images_bytes=frames_bytes,
                system_prompt="You are Andaaz Se, a precise multimodal Indian cooking recipe translator.",
                max_tokens=3000,
            )
            parsed_recipe = extract_json_object(llm_text)
        except Exception as exc:
            # No model available: give a usable recipe from her words, labelled "estimated",
            # instead of an error page. The trace records that Bedrock did not run.
            logger.exception("Bedrock alignment failed; using the offline converter")
            trace.append(
                AgentTraceEvent(
                    step=step4,
                    service=f"Amazon Bedrock ({settings.bedrock_model_id})",
                    status="error",
                    duration_ms=int((time.perf_counter() - t2) * 1000),
                    summary=f"Bedrock unavailable ({type(exc).__name__}); using standard kitchen measures instead.",
                )
            )
            recipe = _recipe_from_words(req, segments, raw_transcript)
            recipe.detected_visual_objects = detected_objects
            recipe.aws_services_used = [*services_used, "Offline andaaz converter"]
            t_save = time.perf_counter()
            saved, save_msg = _store_recipe_in_vault(recipe, settings)
            trace.append(
                AgentTraceEvent(
                    step="5. Persist Recipe Vault",
                    service="Amazon DynamoDB" if saved else "Local Recipe Vault",
                    status="completed",
                    duration_ms=int((time.perf_counter() - t_save) * 1000),
                    summary=save_msg,
                )
            )
            recipe.agent_trace = list(trace)
            return recipe
        services_used.append(f"Amazon Bedrock ({settings.bedrock_model_id})")
        trace.append(
            AgentTraceEvent(
                step=step4,
                service=f"Amazon Bedrock ({settings.bedrock_model_id})",
                status="completed",
                duration_ms=int((time.perf_counter() - t2) * 1000),
                summary="Aligned Amazon Transcribe timestamps with S3 video & keyframes via Bedrock Converse.",
            )
        )

    # Step 5: Persist to Amazon DynamoDB
    t_ddb = time.perf_counter()
    recipe = _build_recipe_from_llm_json(
        parsed_recipe,
        recipe_id=recipe_id,
        mode="aws-live",
        video_s3_uri=req.video_s3_uri,
        raw_transcript=raw_transcript,
        vague_cues_count=len(vague_cues),
        detected_visual_objects=detected_objects,
        aws_services_used=services_used,
        agent_trace=trace,
    )
    saved_ok, ddb_msg = _store_recipe_in_vault(recipe, settings)
    if saved_ok:
        recipe.aws_services_used.append("Amazon DynamoDB")
    recipe.agent_trace.append(
        AgentTraceEvent(
            step="5. Persist Recipe Vault",
            service="Amazon DynamoDB",
            status="completed" if saved_ok else "error",
            duration_ms=int((time.perf_counter() - t_ddb) * 1000),
            summary=ddb_msg,
        )
    )
    trace.emit(recipe.agent_trace[-1])
    return recipe


def translate_recipe_pipeline(req: TranslateRecipeRequest, settings: Settings) -> RecipeResult:
    """Translate recipe instructions and visual cues into Hindi/Tamil/Bengali/Marathi via Amazon Translate."""
    recipe = req.recipe.model_copy(deep=True)
    lang = req.target_language_code

    if settings.use_mock_aws or not settings.has_aws_credentials:
        lang_labels = {
            "hi": "हिन्दी · sample translation, step 1 only",
            "ta": "தமிழ் · sample translation",
            "bn": "বাংলা · sample translation",
            "mr": "मराठी · sample translation",
            "te": "తెలుగు · sample translation",
            "gu": "ગુજરાતી · sample translation",
        }
        recipe.subtitle = f"[{lang_labels.get(lang, lang)}] {recipe.subtitle}"
        if lang == "hi" and recipe.steps:
            recipe.steps[0].exact_translation = (
                "कढ़ाई को मध्यम आंच पर गर्म करें और 3 बड़े चम्मच (45 ml) पिघला हुआ घी डालें।"
            )
            recipe.steps[0].visual_doneness_cue = "घी पूरी तरह पिघल जाए और हल्की चमक दिखे (धुआं न उठे)।"
        recipe.agent_trace.append(
            AgentTraceEvent(
                step="Translate Recipe",
                service="Amazon Translate (Mock)",
                status="mocked",
                duration_ms=40,
                summary=f"Previewed translation for language '{lang}'. Set USE_MOCK_AWS=false for full Amazon Translate.",
            )
        )
        return recipe

    t0 = time.perf_counter()
    recipe.dish_name = translate_text_aws(settings, recipe.dish_name, lang)
    recipe.subtitle = translate_text_aws(settings, recipe.subtitle, lang)
    for step in recipe.steps:
        step.title = translate_text_aws(settings, step.title, lang)
        step.exact_translation = translate_text_aws(settings, step.exact_translation, lang)
        step.visual_doneness_cue = translate_text_aws(settings, step.visual_doneness_cue, lang)
        if step.beginner_warning:
            step.beginner_warning = translate_text_aws(settings, step.beginner_warning, lang)

    if "Amazon Translate" not in recipe.aws_services_used:
        recipe.aws_services_used.append("Amazon Translate")
    recipe.agent_trace.append(
        AgentTraceEvent(
            step="Multilingual Recipe Translation",
            service=f"Amazon Translate (-> {lang})",
            status="completed",
            duration_ms=int((time.perf_counter() - t0) * 1000),
            summary=f"Translated all {len(recipe.steps)} steps and visual checkpoints into '{lang}'.",
        )
    )
    return recipe


def speak_step_pipeline(req: SpeakStepRequest, settings: Settings) -> SpeakStepResponse:
    """Generate MP3 audio with Amazon Polly + S3 cache in live mode; signal browser fallback in mock."""
    if settings.use_mock_aws or not settings.has_aws_credentials:
        return SpeakStepResponse(
            audio_base64=None,
            voice_id="Browser-Speech-Fallback",
            s3_audio_uri=None,
            mode="mock",
        )

    audio_b64, voice_id, s3_uri = synthesize_speech_polly(
        settings, text=req.text, language_code=req.language_code
    )
    return SpeakStepResponse(
        audio_base64=audio_b64,
        voice_id=voice_id,
        s3_audio_uri=s3_uri,
        mode="aws-live",
    )


def share_recipe_pipeline(req: ShareRecipeRequest, settings: Settings) -> ShareRecipeResponse:
    """Format grocery list + steps and send via Amazon SNS."""
    ingredients_lines = "\n".join(
        f"- {ing.name}: {ing.exact_quantity} ({ing.metric_grams_or_ml})"
        for ing in req.recipe.ingredients
    )
    steps_lines = "\n".join(
        f"{st.step_number}. [{st.timestamp_label}] {st.exact_translation} (Check: {st.visual_doneness_cue})"
        for st in req.recipe.steps
    )
    body = (
        f"Andaaz Se Recipe Card: {req.recipe.dish_name}\n"
        f"{req.recipient_note}\n\n"
        f"EXACT INGREDIENTS:\n{ingredients_lines}\n\n"
        f"BEGINNER STEPS:\n{steps_lines}\n"
    )

    if settings.use_mock_aws or not settings.has_aws_credentials:
        return ShareRecipeResponse(
            status="mocked-sent",
            message_id=f"mock-sns-{uuid.uuid4().hex[:8]}",
            topic_arn="arn:aws:sns:us-east-1:000000000000:andaaz-se-family-recipes",
            mode="mock",
        )

    msg_id, topic_arn = publish_recipe_sns(
        settings, subject=f"Andaaz Se Recipe: {req.recipe.dish_name}", message=body
    )
    return ShareRecipeResponse(
        status="sent",
        message_id=msg_id,
        topic_arn=topic_arn,
        mode="aws-live",
    )


def answer_kitchen_question(req: AskKitchenRequest, settings: Settings) -> AskKitchenResponse:
    """Interactive kitchen Q&A helper (uses Bedrock/Strands in live mode, smart step matcher in mock)."""
    if settings.use_mock_aws or not settings.has_aws_credentials:
        q = req.question.lower()
        matched_step = None
        for step in req.recipe.steps:
            if any(
                kw in q
                for kw in ["milk", "doodh", "water", "paani", "carrot", "gajar", "burn", "ghee", "sugar", "cheeni"]
            ):
                if ("milk" in q or "doodh" in q or "water" in q or "paani" in q) and step.step_number == 2:
                    matched_step = step
                    break
                if ("sugar" in q or "cheeni" in q) and step.step_number == 4:
                    matched_step = step
                    break
                if ("ghee" in q or "done" in q or "ready" in q) and step.step_number in {1, 5}:
                    matched_step = step
                    break

        if matched_step is None and req.current_step_number:
            matched_step = next(
                (s for s in req.recipe.steps if s.step_number == req.current_step_number),
                req.recipe.steps[0] if req.recipe.steps else None,
            )
        if matched_step is None and req.recipe.steps:
            matched_step = req.recipe.steps[0]

        if matched_step:
            return AskKitchenResponse(
                answer=(
                    f"Check Step {matched_step.step_number} ({matched_step.timestamp_label}): "
                    f"{matched_step.exact_translation} "
                    f"{matched_step.beginner_warning or ''}"
                ).strip(),
                referenced_step=matched_step.step_number,
                visual_check_tip=matched_step.visual_doneness_cue,
                mode="mock",
            )
        return AskKitchenResponse(
            answer="Keep stirring on Medium heat and verify the visual doneness cue before moving to the next step.",
            referenced_step=1,
            visual_check_tip="Look for moisture evaporation and glossy texture.",
            mode="mock",
        )

    prompt = (
        f"Recipe JSON:\n{req.recipe.model_dump_json()}\n\n"
        f"Current step number: {req.current_step_number}\n"
        f"First-timer's question while cooking: {req.question}\n\n"
        "Respond with ONLY valid JSON: "
        '{"answer": "concise practical guidance", "referenced_step": 2, "visual_check_tip": "what to look for in the pan"}'
    )
    raw = converse_bedrock_multimodal(
        settings=settings,
        prompt_text=prompt,
        system_prompt="You are Dadi's kitchen assistant helping a first-timer follow visual cues safely.",
        max_tokens=600,
    )
    data = extract_json_object(raw)
    return AskKitchenResponse(
        answer=data.get("answer", raw),
        referenced_step=data.get("referenced_step"),
        visual_check_tip=data.get("visual_check_tip", "Check pan texture and moisture."),
        mode="aws-live",
    )
