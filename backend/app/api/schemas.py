from __future__ import annotations

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field, model_validator


# ── Upload ────────────────────────────────────────────────────────────────────

class UploadResponse(BaseModel):
    file_id: str
    size_bytes: int
    extracted_text_length: int
    message: str


# ── Speaker detection ─────────────────────────────────────────────────────────

class DetectSpeakersRequest(BaseModel):
    text: str | None = None
    file_id: str | None = None


class DetectSpeakersResponse(BaseModel):
    speakers: list[str]


# ── Generation ────────────────────────────────────────────────────────────────

class CharacterConfig(BaseModel):
    voice: str
    emotion: str | None = None


class GenerateRequest(BaseModel):
    text: str | None = None
    file_id: str | None = None
    voice: str = "kokoro:af_bella"
    speed: float = Field(default=1.0, ge=0.5, le=2.0)
    character_map: dict[str, CharacterConfig] | None = None
    title: str | None = None  # optional audiobook title for DB record

    @model_validator(mode="after")
    def validate_source(self) -> "GenerateRequest":
        if not self.text and not self.file_id:
            raise ValueError("Either 'text' or 'file_id' must be provided.")
        return self


class GenerateResponse(BaseModel):
    job_id: str
    status: Literal["queued"]


# ── Status / Download ─────────────────────────────────────────────────────────

class StatusResponse(BaseModel):
    job_id: str
    status: Literal["queued", "processing", "completed", "error"]
    progress_percent: int
    error_message: str | None
    created_at: datetime
    completed_at: datetime | None


# ── Engines ───────────────────────────────────────────────────────────────────

class EngineInfo(BaseModel):
    name: str
    display_name: str
    description: str
    license: str
    engine_type: str          # "local" | "api"
    status: str               # "ready" | "unavailable" | "installing"
    is_enabled: bool


# ── Voices ────────────────────────────────────────────────────────────────────

class VoiceInfo(BaseModel):
    voice_id: str
    name: str
    engine_name: str
    gender: str
    tone: str
    language: str
    preview_url: str | None = None


# ── Library ───────────────────────────────────────────────────────────────────

class AudiobookRecord(BaseModel):
    id: str
    title: str
    status: str
    created_at: datetime
    completed_at: datetime | None
    download_url: str | None = None

class UpdateAudiobookRequest(BaseModel):
    title: str

class AddAudiobookRequest(BaseModel):
    title: str
    download_url: str


class LibraryResponse(BaseModel):
    audiobooks: list[AudiobookRecord]
    total: int


# ── Health ────────────────────────────────────────────────────────────────────

class HealthResponse(BaseModel):
    status: Literal["ok"]
    tts_engine: Literal["ready", "unavailable"]
    ffmpeg: Literal["ready", "unavailable"]
    database: Literal["ready", "unavailable"]
