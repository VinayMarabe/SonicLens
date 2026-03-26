from __future__ import annotations

from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import router
from app.config import ensure_directories, settings
from app.services.job_manager import JobManager
from app.services.tts_engine import build_tts_provider


app = FastAPI(
    title=settings.app_name,
    version="2.0.0",
    description="Multi-Voice Audiobook platform powered by Kokoro, Chatterbox, XTTS-v2, Bark & Fish Speech",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

base_dir = Path(__file__).resolve().parents[1]
ensure_directories(base_dir)

router.job_manager = JobManager()  # type: ignore[attr-defined]
router.tts_provider = build_tts_provider()  # type: ignore[attr-defined]

app.include_router(router, prefix=settings.api_prefix)


@app.get("/")
def root() -> dict[str, str]:
    return {
        "message": "Multi-Voice Audiobook API v2 running",
        "docs": "/docs",
        "engines": f"{settings.api_prefix}/engines",
        "voices": f"{settings.api_prefix}/voices",
    }
