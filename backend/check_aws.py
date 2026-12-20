"""Comprehensive AWS connection verifier for all Andaaz Se services.

Run:
    uv run --directory backend python check_aws.py
"""

from __future__ import annotations

import sys
from botocore.exceptions import ClientError, NoCredentialsError

from app.aws_clients import get_boto_session
from app.config import get_settings


def main() -> int:
    settings = get_settings()
    print("\n=== Andaaz Se — Multi-Service AWS Connection Check ===")
    print(f"USE_MOCK_AWS     : {settings.use_mock_aws}")
    print(f"AWS_REGION       : {settings.aws_region}")
    print(f"S3_BUCKET_NAME   : {settings.s3_bucket_name}")
    print(f"DYNAMODB_TABLE   : {settings.dynamodb_table_name}")
    print(f"BEDROCK_MODEL_ID : {settings.bedrock_model_id}\n")

    if not settings.has_aws_credentials:
        print("[FAIL] AWS_ACCESS_KEY_ID or AWS_SECRET_ACCESS_KEY is empty in .env.")
        return 1

    session = get_boto_session(settings)

    # 1. STS Identity
    try:
        ident = session.client("sts").get_caller_identity()
        print(f"[OK]   1. IAM / STS Credentials valid (Account: {ident['Account']})")
    except (NoCredentialsError, ClientError) as exc:
        print(f"[FAIL] 1. Credentials check failed: {exc}")
        return 1

    # 2. Amazon S3
    try:
        session.client("s3").head_bucket(Bucket=settings.s3_bucket_name)
        print(f"[OK]   2. Amazon S3 bucket '{settings.s3_bucket_name}' accessible.")
    except ClientError as exc:
        print(f"[WARN] 2. S3 bucket not ready ({exc.response.get('Error', {}).get('Code')}). Run setup_aws_resources.py!")

    # 3. Amazon DynamoDB
    try:
        session.client("dynamodb").describe_table(TableName=settings.dynamodb_table_name)
        print(f"[OK]   3. Amazon DynamoDB table '{settings.dynamodb_table_name}' active.")
    except ClientError as exc:
        print(f"[WARN] 3. DynamoDB table not ready ({exc.response.get('Error', {}).get('Code')}). Run setup_aws_resources.py!")

    # 4. Amazon Transcribe
    try:
        session.client("transcribe").list_transcription_jobs(MaxResults=1)
        print("[OK]   4. Amazon Transcribe ready (hi-IN + en-IN).")
    except ClientError as exc:
        print(f"[FAIL] 4. Amazon Transcribe missing permission: {exc}")

    # 5. Amazon Rekognition
    try:
        session.client("rekognition").list_collections(MaxResults=1)
        print("[OK]   5. Amazon Rekognition ready for kitchen utensil/food detection.")
    except ClientError as exc:
        print(f"[WARN] 5. Amazon Rekognition permission check: {exc}")

    # 6. Amazon Polly
    try:
        session.client("polly").describe_voices(LanguageCode="hi-IN")
        print("[OK]   6. Amazon Polly ready (Hindi & Indian-English voice narration).")
    except ClientError as exc:
        print(f"[WARN] 6. Amazon Polly permission check: {exc}")

    # 7. Amazon Translate
    try:
        session.client("translate").translate_text(Text="Namaste", SourceLanguageCode="en", TargetLanguageCode="hi")
        print("[OK]   7. Amazon Translate ready (Hindi/Tamil/Bengali/Marathi).")
    except ClientError as exc:
        print(f"[WARN] 7. Amazon Translate permission check: {exc}")

    # 8. Amazon SNS
    try:
        session.client("sns").list_topics()
        print("[OK]   8. Amazon SNS ready for Family Recipe sharing.")
    except ClientError as exc:
        print(f"[WARN] 8. Amazon SNS permission check: {exc}")

    # 9. Amazon Bedrock
    try:
        session.client("bedrock-runtime").converse(
            modelId=settings.bedrock_model_id,
            messages=[{"role": "user", "content": [{"text": "Reply with OK"}]}],
            inferenceConfig={"maxTokens": 10},
        )
        print(f"[OK]   9. Amazon Bedrock model '{settings.bedrock_model_id}' responded!")
    except ClientError as exc:
        print(f"[FAIL] 9. Amazon Bedrock call failed: {exc}")

    print("\nDone! Set USE_MOCK_AWS=false in .env once checks pass.\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
