from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path


@dataclass
class Settings:
    app_name: str = os.getenv("APP_NAME", "Multi Voice Audiobook API")
    api_prefix: str = os.getenv("API_PREFIX", "/api/v1")
    upload_dir: str = os.getenv("UPLOAD_DIR", "uploads")
    temp_dir: str = os.getenv("TEMP_DIR", "temp")
    output_dir: str = os.getenv("OUTPUT_DIR", "outputs")
    default_voice: str = os.getenv("DEFAULT_VOICE", "kokoro:af_bella")
    silence_ms: int = int(os.getenv("SILENCE_MS", "300"))
    max_upload_mb: int = int(os.getenv("MAX_UPLOAD_MB", "50"))
    gemini_api_key: str | None = os.getenv("GEMINI_API_KEY", None)
    database_url: str = os.getenv(
        "DATABASE_URL",
        "postgresql://postgres:MarVin123@localhost:5433/audiobook_db",
    )
    fish_speech_api_key: str = os.getenv("FISH_SPEECH_API_KEY", "")


settings = Settings()


def ensure_directories(base_dir: Path) -> None:
    for dirname in (settings.upload_dir, settings.temp_dir, settings.output_dir):
        (base_dir / dirname).mkdir(parents=True, exist_ok=True)
