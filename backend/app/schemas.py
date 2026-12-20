"""Pydantic data contracts for audio-visual alignment, recipe output, and agent traces."""

from typing import Literal, Optional
from pydantic import BaseModel, Field


class VaguePhraseMatch(BaseModel):
    """A Hinglish/approximate phrase detected in the timestamped transcript."""

    phrase: str
    category: Literal["quantity", "visual_doneness", "timing", "heat_level", "technique"]
    start_sec: float
    end_sec: float
    utterance: str
    window_start_sec: float
    window_end_sec: float


class AlignedStep(BaseModel):
    """One beginner-proof cooking step aligning what Dadi said with what she visually did."""

    step_number: int
    title: str
    start_sec: float
    end_sec: float
    timestamp_label: str
    what_dadi_said: str
    vague_cue_detected: Optional[str] = None
    what_dadi_did_visually: str
    exact_translation: str
    visual_doneness_cue: str
    beginner_warning: Optional[str] = None
    heat_level: Literal["Low", "Medium-Low", "Medium", "Medium-High", "High"] = "Medium"
    estimated_duration_min: int = 5
    frame_preview_url: Optional[str] = None
    # Where the exact measure came from, so a cook knows how much to trust it:
    # seen_in_video (watched the pour/state), heard (Dadi said a number), estimated (kitchen convention).
    measure_basis: Literal["seen_in_video", "heard", "estimated"] = "estimated"
    evidence_sec: Optional[float] = None  # moment in the video that backs the measure


class IngredientItem(BaseModel):
    """Standardized ingredient converted from andaaz/gestures into beginner quantities."""

    name: str
    dadi_phrase: str
    exact_quantity: str
    metric_grams_or_ml: str
    prep_note: str


class AgentTraceEvent(BaseModel):
    """Observability event showing each AWS & Strands Agent step (inspired by FloodSense)."""

    step: str
    service: str
    status: Literal["completed", "mocked", "running", "error"]
    duration_ms: int
    summary: str


class RecipeResult(BaseModel):
    """Complete aligned recipe returned to the frontend."""

    recipe_id: str
    dish_name: str
    subtitle: str
    cook_name: str = "Dadi"
    servings: int = 4
    total_time_minutes: int
    difficulty_for_first_timer: str = "Beginner-Friendly (Visual Checkpoints Included)"
    mode: Literal["mock", "aws-live"]
    video_s3_uri: Optional[str] = None
    raw_transcript: str
    vague_cues_resolved: int
    detected_visual_objects: list[str] = Field(default_factory=list)
    aws_services_used: list[str] = Field(default_factory=list)
    ingredients: list[IngredientItem]
    steps: list[AlignedStep]
    agent_trace: list[AgentTraceEvent]


class TranslateRecipeRequest(BaseModel):
    recipe: RecipeResult
    target_language_code: str = "hi"


class SpeakStepRequest(BaseModel):
    text: str
    language_code: str = "en-IN"


class SpeakStepResponse(BaseModel):
    audio_base64: Optional[str] = None
    content_type: str = "audio/mpeg"
    voice_id: str
    s3_audio_uri: Optional[str] = None
    mode: Literal["mock", "aws-live"]


class ShareRecipeRequest(BaseModel):
    recipe: RecipeResult
    recipient_note: str = ""


class ShareRecipeResponse(BaseModel):
    status: str
    message_id: str
    topic_arn: str
    mode: Literal["mock", "aws-live"]


class SavedRecipeSummary(BaseModel):
    recipe_id: str
    dish_name: str
    subtitle: str
    vague_cues_resolved: int
    total_time_minutes: int
    mode: str
    created_at: str


class UploadUrlRequest(BaseModel):
    filename: str
    content_type: str = "video/mp4"


class UploadUrlResponse(BaseModel):
    upload_url: Optional[str] = None
    s3_uri: str
    object_key: str
    mock_mode: bool


class AnalyzeVideoRequest(BaseModel):
    dish_hint: str = "Gajar ka Halwa"
    video_s3_uri: Optional[str] = None
    custom_transcript: Optional[str] = None
    captured_frames_base64: list[str] = Field(default_factory=list)
    use_demo: bool = False


class AskKitchenRequest(BaseModel):
    question: str
    recipe: RecipeResult
    current_step_number: Optional[int] = None


class AskKitchenResponse(BaseModel):
    answer: str
    referenced_step: Optional[int] = None
    visual_check_tip: str
    mode: Literal["mock", "aws-live"]


class GenerateClipRequest(BaseModel):
    """Ask Amazon Nova Reel for a short AI illustration of one recipe step."""

    recipe_id: str
    dish_name: str = "Indian dish"
    step: AlignedStep


class ClipJobResponse(BaseModel):
    """Status of an Amazon Nova Reel text-to-video job. step_number 0 = the whole-recipe video."""

    job_id: str
    step_number: int
    status: Literal["in_progress", "completed", "failed"]
    prompt: str
    video_url: Optional[str] = None
    download_url: Optional[str] = None
    s3_uri: Optional[str] = None
    message: Optional[str] = None
    mode: Literal["mock", "aws-live"]


class FullRecipeRequest(BaseModel):
    """The whole recipe, as currently shown (possibly translated)."""

    recipe: RecipeResult
    language_code: str = "en-IN"


class NarrationResponse(BaseModel):
    """One MP3 narrating the whole recipe (Amazon Polly), stored in S3."""

    mode: Literal["mock", "aws-live"]
    script: str
    characters: int
    voice_id: str
    audio_url: Optional[str] = None
    download_url: Optional[str] = None
    s3_uri: Optional[str] = None
