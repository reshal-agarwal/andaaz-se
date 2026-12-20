"""AWS Boto3 client wrappers for S3, Transcribe, Bedrock, Rekognition, DynamoDB, Polly, Translate, and SNS."""

from __future__ import annotations

import base64
import json
import time
import urllib.request
from datetime import datetime, timezone
from typing import Any
import boto3
from botocore.exceptions import ClientError

from .config import Settings


def get_boto_session(settings: Settings) -> boto3.Session:
    """Create a boto3 Session using configured credentials or default AWS profile."""
    # Explicit keys only when both are set; on Lambda these come from the role and need the
    # session token too. Otherwise let boto3's default chain (profile, SSO, role) resolve them.
    if settings.aws_access_key_id.strip() and settings.aws_secret_access_key.strip():
        return boto3.Session(
            aws_access_key_id=settings.aws_access_key_id,
            aws_secret_access_key=settings.aws_secret_access_key,
            aws_session_token=settings.aws_session_token or None,
            region_name=settings.aws_region,
        )
    return boto3.Session(region_name=settings.aws_region)


def create_presigned_upload_url(
    settings: Settings, object_key: str, content_type: str = "video/mp4", expires_in: int = 900
) -> str:
    """Generate a presigned S3 PUT URL so the React frontend can upload video directly to S3."""
    session = get_boto_session(settings)
    s3 = session.client("s3")
    return s3.generate_presigned_url(
        ClientMethod="put_object",
        Params={
            "Bucket": settings.s3_bucket_name,
            "Key": object_key,
            "ContentType": content_type,
        },
        ExpiresIn=expires_in,
    )


def upload_bytes_to_s3(settings: Settings, object_key: str, data: bytes, content_type: str) -> str:
    """Upload raw bytes (e.g., extracted frame, Polly MP3, or JSON) to S3 and return s3:// URI."""
    session = get_boto_session(settings)
    s3 = session.client("s3")
    s3.put_object(
        Bucket=settings.s3_bucket_name,
        Key=object_key,
        Body=data,
        ContentType=content_type,
    )
    return f"s3://{settings.s3_bucket_name}/{object_key}"


def start_and_wait_transcribe(
    settings: Settings,
    video_s3_uri: str,
    job_name: str,
    media_format: str = "mp4",
    timeout_sec: int = 300,
) -> dict[str, Any]:
    """Run Amazon Transcribe with Hinglish multi-language detection and wait for word-level JSON."""
    session = get_boto_session(settings)
    transcribe = session.client("transcribe")

    transcribe.start_transcription_job(
        TranscriptionJobName=job_name,
        Media={"MediaFileUri": video_s3_uri},
        MediaFormat=media_format,
        IdentifyMultipleLanguages=True,
        LanguageOptions=settings.language_options or ["hi-IN", "en-IN"],
        OutputBucketName=settings.s3_bucket_name,
        OutputKey=f"transcripts/{job_name}.json",
    )

    deadline = time.time() + timeout_sec
    while time.time() < deadline:
        status_resp = transcribe.get_transcription_job(TranscriptionJobName=job_name)
        job = status_resp["TranscriptionJob"]
        state = job["TranscriptionJobStatus"]
        if state == "COMPLETED":
            s3 = session.client("s3")
            try:
                obj = s3.get_object(
                    Bucket=settings.s3_bucket_name,
                    Key=f"transcripts/{job_name}.json",
                )
                return json.loads(obj["Body"].read().decode("utf-8"))
            except ClientError:
                uri = job["Transcript"]["TranscriptFileUri"]
                with urllib.request.urlopen(uri) as resp:  # noqa: S310
                    return json.loads(resp.read().decode("utf-8"))
        if state == "FAILED":
            reason = job.get("FailureReason", "Unknown Transcribe error")
            raise RuntimeError(f"Amazon Transcribe failed: {reason}")
        time.sleep(3)

    raise TimeoutError(f"Amazon Transcribe job '{job_name}' timed out after {timeout_sec}s")


def infer_video_format_from_uri(s3_uri: str) -> str:
    ext = s3_uri.rsplit(".", 1)[-1].lower() if "." in s3_uri else "mp4"
    return ext if ext in {"mp4", "mov", "mkv", "webm", "flv", "mpeg", "mpg", "wmv", "3gp"} else "mp4"


def detect_frame_objects_rekognition(
    settings: Settings, frames_bytes: list[bytes], min_confidence: float = 65.0
) -> list[str]:
    """Use Amazon Rekognition DetectLabels on browser-captured cooking keyframes."""
    if not frames_bytes:
        return []
    session = get_boto_session(settings)
    rekognition = session.client("rekognition")
    labels_seen: list[str] = []
    seen_lower: set[str] = set()

    for img_bytes in frames_bytes[:4]:
        resp = rekognition.detect_labels(
            Image={"Bytes": img_bytes},
            MaxLabels=12,
            MinConfidence=min_confidence,
        )
        for lbl in resp.get("Labels", []):
            name = lbl["Name"]
            if name.lower() not in seen_lower:
                seen_lower.add(name.lower())
                labels_seen.append(name)
    return labels_seen


def converse_bedrock_multimodal(
    settings: Settings,
    prompt_text: str,
    video_s3_uri: str | None = None,
    images_bytes: list[bytes] | None = None,
    system_prompt: str = "",
    max_tokens: int = 2500,
) -> str:
    """Call Amazon Bedrock Converse API with optional S3 video (Nova Pro) and/or frame images."""
    session = get_boto_session(settings)
    client = session.client("bedrock-runtime")

    content_blocks: list[dict[str, Any]] = []
    if video_s3_uri:
        content_blocks.append(
            {
                "video": {
                    "format": infer_video_format_from_uri(video_s3_uri),
                    "source": {"s3Location": {"uri": video_s3_uri}},
                }
            }
        )

    for img_bytes in images_bytes or []:
        content_blocks.append({"image": {"format": "jpeg", "source": {"bytes": img_bytes}}})

    content_blocks.append({"text": prompt_text})

    kwargs: dict[str, Any] = {
        "modelId": settings.bedrock_model_id,
        "messages": [{"role": "user", "content": content_blocks}],
        "inferenceConfig": {"maxTokens": max_tokens, "temperature": 0.2},
    }
    if system_prompt:
        kwargs["system"] = [{"text": system_prompt}]

    response = client.converse(**kwargs)
    parts = response["output"]["message"]["content"]
    return "\n".join(p["text"] for p in parts if "text" in p)


def save_recipe_dynamodb(settings: Settings, recipe_dict: dict[str, Any]) -> None:
    """Persist aligned recipe JSON into Amazon DynamoDB Recipe Vault."""
    session = get_boto_session(settings)
    ddb = session.resource("dynamodb")
    table = ddb.Table(settings.dynamodb_table_name)
    table.put_item(
        Item={
            "recipe_id": recipe_dict["recipe_id"],
            "dish_name": recipe_dict.get("dish_name", "Dadi's Recipe"),
            "subtitle": recipe_dict.get("subtitle", ""),
            "vague_cues_resolved": int(recipe_dict.get("vague_cues_resolved", 0)),
            "total_time_minutes": int(recipe_dict.get("total_time_minutes", 30)),
            "mode": recipe_dict.get("mode", "aws-live"),
            "created_at": datetime.now(timezone.utc).isoformat(),
            "payload_json": json.dumps(recipe_dict, ensure_ascii=False),
        }
    )


def list_recipes_dynamodb(settings: Settings, limit: int = 12) -> list[dict[str, Any]]:
    """List saved recipes from Amazon DynamoDB."""
    session = get_boto_session(settings)
    ddb = session.resource("dynamodb")
    table = ddb.Table(settings.dynamodb_table_name)
    resp = table.scan(Limit=limit)
    items = resp.get("Items", [])
    items.sort(key=lambda x: x.get("created_at", ""), reverse=True)
    return items


def get_recipe_dynamodb(settings: Settings, recipe_id: str) -> dict[str, Any] | None:
    """Fetch a full saved recipe from Amazon DynamoDB by recipe_id."""
    session = get_boto_session(settings)
    ddb = session.resource("dynamodb")
    table = ddb.Table(settings.dynamodb_table_name)
    resp = table.get_item(Key={"recipe_id": recipe_id})
    item = resp.get("Item")
    if not item:
        return None
    return json.loads(item["payload_json"])


def _polly_mp3(polly: Any, text: str, lang: str) -> tuple[bytes, str]:
    """Kajal (neural, natural Hindi + Indian English); fall back to Aditi (standard) if neural fails."""
    for voice, engine in (("Kajal", "neural"), ("Aditi", "standard")):
        try:
            resp = polly.synthesize_speech(
                Text=text, OutputFormat="mp3", VoiceId=voice, Engine=engine, LanguageCode=lang
            )
            return resp["AudioStream"].read(), voice
        except Exception:
            if voice == "Aditi":
                raise
    raise RuntimeError("unreachable")


def synthesize_speech_polly(
    settings: Settings, text: str, language_code: str = "en-IN", recipe_key_hint: str = "step"
) -> tuple[str, str, str]:
    """Synthesize Hindi/Indian-English voice narration via Amazon Polly and cache MP3 in S3."""
    session = get_boto_session(settings)
    polly = session.client("polly")
    audio_bytes, voice_id = _polly_mp3(polly, text[:2800], "hi-IN" if language_code == "hi-IN" else "en-IN")
    s3_key = f"audio/{recipe_key_hint}-{int(time.time())}.mp3"
    s3_uri = upload_bytes_to_s3(settings, s3_key, audio_bytes, "audio/mpeg")
    return base64.b64encode(audio_bytes).decode("ascii"), voice_id, s3_uri


def translate_text_aws(settings: Settings, text: str, target_language_code: str) -> str:
    """Translate recipe instructions using Amazon Translate."""
    if not text.strip():
        return text
    session = get_boto_session(settings)
    translate = session.client("translate")
    resp = translate.translate_text(
        Text=text[:4500],
        SourceLanguageCode="auto",
        TargetLanguageCode=target_language_code,
    )
    return resp["TranslatedText"]


def publish_recipe_sns(settings: Settings, subject: str, message: str) -> tuple[str, str]:
    """Publish formatted family recipe & grocery list via Amazon SNS."""
    session = get_boto_session(settings)
    sns = session.client("sns")
    topic_arn = settings.sns_topic_arn.strip()
    if not topic_arn:
        topic_resp = sns.create_topic(Name="andaaz-se-family-recipes")
        topic_arn = topic_resp["TopicArn"]

    resp = sns.publish(
        TopicArn=topic_arn,
        Subject=subject[:95],
        Message=message,
    )
    return resp["MessageId"], topic_arn


def start_nova_reel_clip(settings: Settings, prompt: str, seed: int, s3_prefix: str) -> str:
    """Start an async Amazon Nova Reel text-to-video job (6 s, 1280x720) that writes an MP4 to S3."""
    session = get_boto_session(settings)
    client = session.client("bedrock-runtime")
    resp = client.start_async_invoke(
        modelId=settings.nova_reel_model_id,
        modelInput={
            "taskType": "TEXT_VIDEO",
            "textToVideoParams": {"text": prompt[:512]},
            "videoGenerationConfig": {
                "durationSeconds": 6,
                "fps": 24,
                "dimension": "1280x720",
                "seed": seed,
            },
        },
        outputDataConfig={
            "s3OutputDataConfig": {"s3Uri": f"s3://{settings.s3_bucket_name}/{s3_prefix}"}
        },
    )
    return resp["invocationArn"]


def start_nova_reel_multishot(settings: Settings, shots: list[str], seed: int, s3_prefix: str) -> str:
    """Start one Nova Reel job that renders several 6 s shots (2-20) into a single MP4 in S3."""
    session = get_boto_session(settings)
    client = session.client("bedrock-runtime")
    resp = client.start_async_invoke(
        modelId=settings.nova_reel_model_id,
        modelInput={
            "taskType": "MULTI_SHOT_MANUAL",
            "multiShotManualParams": {"shots": [{"text": text[:512]} for text in shots[:20]]},
            "videoGenerationConfig": {"fps": 24, "dimension": "1280x720", "seed": seed},
        },
        outputDataConfig={
            "s3OutputDataConfig": {"s3Uri": f"s3://{settings.s3_bucket_name}/{s3_prefix}"}
        },
    )
    return resp["invocationArn"]


def presign_s3_get(settings: Settings, s3_uri: str, download_name: str | None = None, expires_in: int = 3600) -> str:
    """Presigned HTTPS GET for an s3:// URI. With download_name the browser saves it as a file."""
    bucket, key = s3_uri.removeprefix("s3://").split("/", 1)
    params: dict[str, Any] = {"Bucket": bucket, "Key": key}
    if download_name:
        params["ResponseContentDisposition"] = f'attachment; filename="{download_name}"'
    return get_boto_session(settings).client("s3").generate_presigned_url(
        ClientMethod="get_object", Params=params, ExpiresIn=expires_in
    )


def synthesize_long_speech_polly(settings: Settings, chunks: list[str], language_code: str, s3_key: str) -> tuple[str, str]:
    """Narrate long text with Amazon Polly in <=2,800-char chunks, join the MP3s, store one file in S3."""
    session = get_boto_session(settings)
    polly = session.client("polly")
    lang = "hi-IN" if language_code == "hi-IN" else "en-IN"
    audio = bytearray()
    voice = "Kajal"
    for chunk in chunks:
        mp3, voice = _polly_mp3(polly, chunk, lang)
        audio.extend(mp3)
    return upload_bytes_to_s3(settings, s3_key, bytes(audio), "audio/mpeg"), voice


def get_nova_reel_clip(settings: Settings, invocation_arn: str) -> dict[str, Any]:
    """Poll a Nova Reel job. On completion, return a presigned HTTPS URL for the MP4."""
    session = get_boto_session(settings)
    client = session.client("bedrock-runtime")
    job = client.get_async_invoke(invocationArn=invocation_arn)
    status = job["status"]  # InProgress | Completed | Failed
    result: dict[str, Any] = {"status": status, "message": job.get("failureMessage")}
    if status == "Completed":
        output_prefix = job["outputDataConfig"]["s3OutputDataConfig"]["s3Uri"].rstrip("/")
        s3_uri = f"{output_prefix}/output.mp4"
        result["s3_uri"] = s3_uri
        result["video_url"] = presign_s3_get(settings, s3_uri)
        result["download_url"] = presign_s3_get(settings, s3_uri, download_name="andaaz-se-video.mp4")
    return result
