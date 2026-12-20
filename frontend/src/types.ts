export interface AlignedStep {
  step_number: number;
  title: string;
  start_sec: number;
  end_sec: number;
  timestamp_label: string;
  what_dadi_said: string;
  vague_cue_detected?: string | null;
  what_dadi_did_visually: string;
  exact_translation: string;
  visual_doneness_cue: string;
  beginner_warning?: string | null;
  heat_level: "Low" | "Medium-Low" | "Medium" | "Medium-High" | "High";
  estimated_duration_min: number;
  frame_preview_url?: string | null;
  measure_basis?: "seen_in_video" | "heard" | "estimated";
  evidence_sec?: number | null;
}

export interface IngredientItem {
  name: string;
  dadi_phrase: string;
  exact_quantity: string;
  metric_grams_or_ml: string;
  prep_note: string;
}

export interface AgentTraceEvent {
  step: string;
  service: string;
  status: "completed" | "mocked" | "running" | "error";
  duration_ms: number;
  summary: string;
}

export interface RecipeResult {
  recipe_id: string;
  dish_name: string;
  subtitle: string;
  cook_name: string;
  servings: number;
  total_time_minutes: number;
  difficulty_for_first_timer: string;
  mode: "mock" | "aws-live";
  video_s3_uri?: string | null;
  raw_transcript: string;
  vague_cues_resolved: number;
  detected_visual_objects: string[];
  aws_services_used: string[];
  ingredients: IngredientItem[];
  steps: AlignedStep[];
  agent_trace: AgentTraceEvent[];
}

export interface SavedRecipeSummary {
  recipe_id: string;
  dish_name: string;
  subtitle: string;
  vague_cues_resolved: number;
  total_time_minutes: number;
  mode: string;
  created_at: string;
}

export interface SpeakStepResponse {
  audio_base64?: string | null;
  content_type: string;
  voice_id: string;
  s3_audio_uri?: string | null;
  mode: "mock" | "aws-live";
}

export interface ShareRecipeResponse {
  status: string;
  message_id: string;
  topic_arn: string;
  mode: "mock" | "aws-live";
}

export interface AwsStatus {
  use_mock_aws: boolean;
  has_aws_credentials: boolean;
  aws_region: string;
  s3_bucket_name: string;
  dynamodb_table_name?: string;
  bedrock_model_id: string;
  polly_voice_id?: string;
  transcribe_languages: string[];
  services?: string[];
  mode: "mock" | "aws-live";
}

export interface AskKitchenResponse {
  answer: string;
  referenced_step?: number | null;
  visual_check_tip: string;
  mode: "mock" | "aws-live";
}

export interface ClipJob {
  job_id: string;
  step_number: number;
  status: "in_progress" | "completed" | "failed";
  prompt: string;
  video_url?: string | null;
  download_url?: string | null;
  s3_uri?: string | null;
  message?: string | null;
  mode: "mock" | "aws-live";
}

export interface NarrationResponse {
  mode: "mock" | "aws-live";
  script: string;
  characters: number;
  voice_id: string;
  audio_url?: string | null;
  download_url?: string | null;
  s3_uri?: string | null;
}
