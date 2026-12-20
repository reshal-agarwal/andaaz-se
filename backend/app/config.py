"""Application configuration loaded from environment variables."""

from functools import lru_cache
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


ROOT_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    """Runtime settings for Andaaz Se backend."""

    use_mock_aws: bool = True
    aws_access_key_id: str = ""
    aws_secret_access_key: str = ""
    aws_session_token: str = ""  # set by Lambda (role credentials) and by temporary keys
    aws_region: str = "us-east-1"
    s3_bucket_name: str = "andaaz-se-kitchen-media"
    bedrock_model_id: str = "us.amazon.nova-pro-v1:0"
    nova_reel_model_id: str = "amazon.nova-reel-v1:1"
    transcribe_languages: str = "hi-IN,en-IN"
    dynamodb_table_name: str = "andaaz-se-recipes"
    polly_voice_id: str = "Kajal"
    sns_topic_arn: str = ""
    backend_port: int = 8000
    frontend_origin: str = "http://localhost:5173"

    model_config = SettingsConfigDict(
        env_file=str(ROOT_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def language_options(self) -> list[str]:
        return [lang.strip() for lang in self.transcribe_languages.split(",") if lang.strip()]

    @property
    def has_aws_credentials(self) -> bool:
        """Static keys from .env, or any default-chain credentials (IAM role on Lambda, ~/.aws)."""
        if self.aws_access_key_id.strip() and self.aws_secret_access_key.strip():
            return True
        return _default_chain_has_credentials()


@lru_cache
def _default_chain_has_credentials() -> bool:
    try:
        import boto3

        return boto3.Session().get_credentials() is not None
    except Exception:
        return False


@lru_cache
def get_settings() -> Settings:
    return Settings()
