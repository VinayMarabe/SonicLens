"""
SQLAlchemy ORM models for PostgreSQL persistence.
Tables: tts_engines, voices, audiobooks, generation_jobs
"""
from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import (
    Boolean,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db import Base


def _now() -> datetime:
    return datetime.now(timezone.utc)


class TTSEngine(Base):
    __tablename__ = "tts_engines"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(64), unique=True, nullable=False)
    display_name: Mapped[str] = mapped_column(String(128), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=True)
    license: Mapped[str] = mapped_column(String(64), nullable=True)
    engine_type: Mapped[str] = mapped_column(String(32), default="local")  # local / api
    status: Mapped[str] = mapped_column(String(32), default="ready")  # ready / unavailable / installing
    is_enabled: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_now, server_default=func.now()
    )

    voices: Mapped[list[Voice]] = relationship("Voice", back_populates="engine", cascade="all, delete-orphan")


class Voice(Base):
    __tablename__ = "voices"
    __table_args__ = (UniqueConstraint("voice_id", name="uq_voice_id"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    voice_id: Mapped[str] = mapped_column(String(128), unique=True, nullable=False)
    name: Mapped[str] = mapped_column(String(128), nullable=False)
    engine_name: Mapped[str] = mapped_column(
        String(64), ForeignKey("tts_engines.name", ondelete="CASCADE"), nullable=False
    )
    gender: Mapped[str] = mapped_column(String(32), default="Neutral")
    tone: Mapped[str] = mapped_column(String(128), default="Natural")
    language: Mapped[str] = mapped_column(String(16), default="en")
    preview_path: Mapped[str | None] = mapped_column(String(512), nullable=True)

    engine: Mapped[TTSEngine] = relationship("TTSEngine", back_populates="voices")


class Audiobook(Base):
    __tablename__ = "audiobooks"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)  # UUID string
    title: Mapped[str] = mapped_column(String(256), nullable=False, default="Untitled Audiobook")
    status: Mapped[str] = mapped_column(String(32), default="queued")
    output_path: Mapped[str | None] = mapped_column(String(512), nullable=True)
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_now, server_default=func.now()
    )
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    jobs: Mapped[list[GenerationJob]] = relationship(
        "GenerationJob", back_populates="audiobook", cascade="all, delete-orphan"
    )


class GenerationJob(Base):
    __tablename__ = "generation_jobs"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)  # UUID string
    audiobook_id: Mapped[str | None] = mapped_column(
        String(64), ForeignKey("audiobooks.id", ondelete="SET NULL"), nullable=True
    )
    status: Mapped[str] = mapped_column(String(32), default="queued")
    progress_percent: Mapped[int] = mapped_column(Integer, default=0)
    output_path: Mapped[str | None] = mapped_column(String(512), nullable=True)
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_now, server_default=func.now()
    )
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    audiobook: Mapped[Audiobook | None] = relationship("Audiobook", back_populates="jobs")
