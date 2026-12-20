"""One-command AWS resource provisioner for Andaaz Se.

Automatically creates and configures:
1. Amazon S3 bucket + browser CORS rules
2. Amazon DynamoDB table ('andaaz-se-recipes') for Family Recipe Vault
3. Amazon SNS topic ('andaaz-se-family-recipes') for sharing recipes

Run after adding your AWS keys to .env:
    uv run --directory backend python ../infra/setup_aws_resources.py
"""

from __future__ import annotations

import sys
from pathlib import Path
from botocore.exceptions import ClientError

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))

from app.aws_clients import get_boto_session  # noqa: E402
from app.config import get_settings  # noqa: E402


def setup_s3(session, bucket: str, region: str, frontend_origin: str) -> None:
    s3 = session.client("s3")
    try:
        s3.head_bucket(Bucket=bucket)
        print(f"[OK] S3 bucket '{bucket}' already exists.")
    except ClientError as exc:
        if exc.response.get("Error", {}).get("Code") in {"403", "Forbidden"}:
            raise SystemExit(
                f"[ERROR] S3 bucket name '{bucket}' is already owned by another AWS account. "
                "Bucket names are global: set a unique S3_BUCKET_NAME in .env "
                "(e.g. andaaz-se-kitchen-media-yourname-2026) and re-run."
            ) from exc
        print(f"[INFO] Creating S3 bucket '{bucket}' in '{region}'...")
        if region == "us-east-1":
            s3.create_bucket(Bucket=bucket)
        else:
            s3.create_bucket(
                Bucket=bucket,
                CreateBucketConfiguration={"LocationConstraint": region},
            )
        print(f"[OK] Created S3 bucket '{bucket}'.")

    s3.put_bucket_cors(
        Bucket=bucket,
        CORSConfiguration={
            "CORSRules": [
                {
                    "AllowedHeaders": ["*"],
                    "AllowedMethods": ["GET", "PUT", "POST", "HEAD"],
                    "AllowedOrigins": [
                        frontend_origin,
                        "http://localhost:5173",
                        "http://127.0.0.1:5173",
                    ],
                    "ExposeHeaders": ["ETag"],
                    "MaxAgeSeconds": 3000,
                }
            ]
        },
    )
    print(f"[OK] Configured browser upload CORS on S3 bucket '{bucket}'.")


def setup_dynamodb(session, table_name: str) -> None:
    ddb = session.client("dynamodb")
    try:
        ddb.describe_table(TableName=table_name)
        print(f"[OK] DynamoDB table '{table_name}' already exists.")
    except ClientError as exc:
        if exc.response.get("Error", {}).get("Code") != "ResourceNotFoundException":
            raise
        print(f"[INFO] Creating DynamoDB table '{table_name}' (PAY_PER_REQUEST)...")
        ddb.create_table(
            TableName=table_name,
            KeySchema=[{"AttributeName": "recipe_id", "KeyType": "HASH"}],
            AttributeDefinitions=[{"AttributeName": "recipe_id", "AttributeType": "S"}],
            BillingMode="PAY_PER_REQUEST",
        )
        waiter = ddb.get_waiter("table_exists")
        waiter.wait(TableName=table_name)
        print(f"[OK] Created DynamoDB table '{table_name}'.")


def setup_sns(session) -> str:
    sns = session.client("sns")
    resp = sns.create_topic(Name="andaaz-se-family-recipes")
    topic_arn = resp["TopicArn"]
    print(f"[OK] Amazon SNS topic ready: {topic_arn}")
    print("     (Optional) Add this to .env as SNS_TOPIC_ARN and subscribe your email in AWS SNS Console.")
    return topic_arn


def main() -> int:
    settings = get_settings()
    if not settings.has_aws_credentials:
        print("[ERROR] Please paste AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY in .env first.")
        return 1

    session = get_boto_session(settings)
    print("\n=== Andaaz Se — 1-Command AWS Resource Setup ===\n")
    setup_s3(session, settings.s3_bucket_name, settings.aws_region, settings.frontend_origin)
    setup_dynamodb(session, settings.dynamodb_table_name)
    setup_sns(session)
    print("\nAll AWS resources are provisioned! Run check_aws.py next.\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
