from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Runtime configuration for the road-damage inference service."""

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    # Path to the trained YOLO weights file. When unset or missing, /predict
    # answers 503 model_not_loaded instead of inventing detections.
    model_weights: str = ""
    # Registry file that records version, trained-on dataset and evaluation metrics.
    model_registry: str = "models/registry.json"
    # Default label set used to map detector classes to InfraPulse categories.
    dataset_profile: str = "rdd2022"
    default_conf_threshold: float = 0.35
    max_upload_bytes: int = 12 * 1024 * 1024
    allowed_media_types: tuple[str, ...] = ("image/jpeg", "image/png", "image/webp", "image/heic", "image/heif")
    # Optional shared secret. When set, /predict and /model require
    # "Authorization: Bearer <AI_SERVICE_TOKEN>"; leave empty to keep them open
    # (only safe when the service sits behind private networking).
    ai_service_token: str = ""
    service_version: str = "1.0.0"


@lru_cache
def get_settings() -> Settings:
    return Settings()


def resolve_path(value: str) -> Path:
    path = Path(value)
    return path if path.is_absolute() else (Path(__file__).resolve().parent.parent / path)
