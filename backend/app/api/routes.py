from __future__ import annotations

import shutil
import uuid
from datetime import datetime, timezone
from pathlib import Path

from fastapi import APIRouter, BackgroundTasks, Depends, File, HTTPException, UploadFile
from fastapi.responses import FileResponse

from app.api.schemas import (
    AudiobookRecord,
    CharacterConfig,
    DetectSpeakersRequest,
    DetectSpeakersResponse,
    EngineInfo,
    GenerateRequest,
    GenerateResponse,
    HealthResponse,
    LibraryResponse,
    StatusResponse,
    UploadResponse,
    VoiceInfo,
    UpdateAudiobookRequest,
)
from app.config import Settings, settings
from app.services.audio_mixer import merge_wav_files
from app.services.job_manager import JobManager
from app.services.text_processor import (
    detect_speakers,
    extract_script_with_llm,
    extract_text_from_pdf,
    extract_text_from_txt,
    split_sentences,
)
from app.services.tts_engine import TTSProvider, ENGINE_METADATA, ALL_VOICES

router = APIRouter()

# In-memory text store (keyed by file_id)
_uploaded_texts: dict[str, str] = {}


# ── Background job helpers ────────────────────────────────────────────────────

def run_generation_job(
    job_manager: JobManager,
    tts_provider: TTSProvider,
    app_dir: Path,
    cfg: Settings,
    job_id: str,
    text: str,
    default_voice: str,
    speed: float,
    character_map: dict[str, CharacterConfig] | None,
    title: str | None = None,
) -> None:
    try:
        job_manager.update_job(job_id, status="processing", progress_percent=5)

        sentences_data = split_sentences(text)
        if not sentences_data:
            raise ValueError("No valid sentences found in input text.")

        job_temp_dir = app_dir / cfg.temp_dir / job_id
        job_temp_dir.mkdir(parents=True, exist_ok=True)
        chunk_paths: list[Path] = []

        total = len(sentences_data)
        for i, sentence_item in enumerate(sentences_data):
            sentence_text = sentence_item["text"]
            speaker = sentence_item["speaker"]

            voice_to_use = default_voice
            if character_map and speaker in character_map:
                voice_to_use = character_map[speaker].voice

            chunk_path = job_temp_dir / f"chunk_{i:05d}.wav"
            tts_provider.synthesize_to_wav(sentence_text, voice=voice_to_use, output_path=chunk_path, speed=speed)
            chunk_paths.append(chunk_path)

            pct = int(((i + 1) / total) * 85)
            job_manager.update_job(job_id, progress_percent=5 + pct)

        output_filename = f"audiobook_{job_id}.wav"
        output_path = app_dir / cfg.output_dir / output_filename
        merge_wav_files(chunk_paths, output_path=output_path, silence_ms=cfg.silence_ms)

        job_manager.update_job(
            job_id,
            status="completed",
            progress_percent=100,
            output_path=str(output_path),
            error_message=None,
        )

        # Persist to PostgreSQL (non-blocking best-effort)
        try:
            import asyncio
            asyncio.run(_persist_audiobook(job_id, title or "Untitled Audiobook", str(output_path)))
        except Exception as db_err:
            import logging
            logging.getLogger(__name__).warning(f"DB persist failed (non-fatal): {db_err}")

    except Exception as exc:
        job_manager.update_job(job_id, status="error", error_message=str(exc), progress_percent=100)


async def _persist_audiobook(job_id: str, title: str, output_path: str) -> None:
    """Write a completed audiobook record to PostgreSQL."""
    from app.db import get_db_session
    from app.models.db_models import Audiobook

    async with get_db_session() as session:
        ab = Audiobook(
            id=job_id,
            title=title,
            status="completed",
            output_path=output_path,
            created_at=datetime.now(timezone.utc),
            completed_at=datetime.now(timezone.utc),
        )
        session.add(ab)


# ── Upload ────────────────────────────────────────────────────────────────────

@router.post("/upload", response_model=UploadResponse)
async def upload_text_file(file: UploadFile = File(...)) -> UploadResponse:
    if not file.filename or not (
        file.filename.lower().endswith(".txt") or file.filename.lower().endswith(".pdf")
    ):
        raise HTTPException(status_code=400, detail="Only .txt and .pdf uploads are supported.")

    file_id = str(uuid.uuid4())
    app_dir = Path(__file__).resolve().parents[2]
    ext = ".pdf" if file.filename.lower().endswith(".pdf") else ".txt"
    target = app_dir / settings.upload_dir / f"{file_id}{ext}"

    with target.open("wb") as out:
        shutil.copyfileobj(file.file, out)

    text = extract_text_from_pdf(target) if ext == ".pdf" else extract_text_from_txt(target)
    _uploaded_texts[file_id] = text

    return UploadResponse(
        file_id=file_id,
        size_bytes=target.stat().st_size,
        extracted_text_length=len(text),
        message="File uploaded successfully",
    )


# ── Speaker detection ─────────────────────────────────────────────────────────

@router.post("/detect-speakers", response_model=DetectSpeakersResponse)
async def api_detect_speakers(payload: DetectSpeakersRequest) -> DetectSpeakersResponse:
    text = (payload.text or "").strip()
    if not text and payload.file_id:
        text = _uploaded_texts.get(payload.file_id, "").strip()
    if not text:
        raise HTTPException(status_code=400, detail="No input text found.")

    try:
        import asyncio
        if settings.gemini_api_key:
            # Try LLM but don't let it hang forever. Fall back to our robust local heuristic.
            def _call_llm():
                return extract_script_with_llm(text, settings.gemini_api_key)
            
            # Using threadpool for sync LLM call
            loop = asyncio.get_event_loop()
            script = await asyncio.wait_for(loop.run_in_executor(None, _call_llm), timeout=5.0)
            
            if script:
                speakers = list({line["speaker"] for line in script if line["speaker"] != "Narrator"})
                speakers.insert(0, "Narrator")
                return DetectSpeakersResponse(speakers=speakers)
    except Exception as e:
        import logging
        logging.getLogger(__name__).warning(f"LLM Speaker detection failed or timed out: {e}. Falling back to local heuristic.")
        pass

    # Fallback to local regex heuristic
    return DetectSpeakersResponse(speakers=detect_speakers(text))


# ── Generation ────────────────────────────────────────────────────────────────

@router.post("/generate", response_model=GenerateResponse, status_code=202)
async def generate(
    payload: GenerateRequest,
    background_tasks: BackgroundTasks,
    job_manager: JobManager = Depends(lambda: router.job_manager),
    tts_provider: TTSProvider = Depends(lambda: router.tts_provider),
) -> GenerateResponse:
    text = (payload.text or "").strip()
    if not text and payload.file_id:
        text = _uploaded_texts.get(payload.file_id, "").strip()
    if not text:
        raise HTTPException(status_code=400, detail="No input text found. Provide text or a valid file_id.")

    job_id = str(uuid.uuid4())
    job_manager.create_job(job_id)
    app_dir = Path(__file__).resolve().parents[2]

    background_tasks.add_task(
        run_generation_job,
        job_manager,
        tts_provider,
        app_dir,
        settings,
        job_id,
        text,
        payload.voice,
        payload.speed,
        payload.character_map,
        payload.title,
    )
    return GenerateResponse(job_id=job_id, status="queued")


# ── Status ────────────────────────────────────────────────────────────────────

@router.get("/status/{job_id}", response_model=StatusResponse)
async def status(
    job_id: str, job_manager: JobManager = Depends(lambda: router.job_manager)
) -> StatusResponse:
    job = job_manager.get_job(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="job_id not found")
    return StatusResponse(
        job_id=job.job_id,
        status=job.status,  # type: ignore[arg-type]
        progress_percent=job.progress_percent,
        error_message=job.error_message,
        created_at=job.created_at,
        completed_at=job.completed_at,
    )


# ── Preview ───────────────────────────────────────────────────────────────────

@router.get("/preview")
async def preview_voice(
    voice: str,
    text: str | None = None,
    tts_provider: TTSProvider = Depends(lambda: router.tts_provider),
) -> FileResponse:
    app_dir = Path(__file__).resolve().parents[2]
    preview_dir = app_dir / settings.temp_dir / "previews"
    preview_dir.mkdir(parents=True, exist_ok=True)

    safe_voice = "".join(c for c in voice if c.isalnum() or c in "-_:")
    output_path = preview_dir / f"preview_{safe_voice.replace(':', '_')}_{uuid.uuid4().hex[:8]}.wav"

    # Build a demo snippet when none provided
    engine_name = voice.split(":")[0] if ":" in voice else "voice"
    voice_label = voice.split(":")[-1] if ":" in voice else voice
    snippet = text or f"Hello, this is a demo of {voice_label} powered by {engine_name}."

    tts_provider.synthesize_to_wav(snippet, voice=voice, output_path=output_path)

    # Best-effort: update preview_path in DB
    try:
        from app.db import get_db_session
        from app.models.db_models import Voice as VoiceModel
        from sqlalchemy import select

        async with get_db_session() as session:
            result = await session.execute(
                select(VoiceModel).where(VoiceModel.voice_id == voice)
            )
            v = result.scalar_one_or_none()
            if v:
                v.preview_path = str(output_path)
    except Exception:
        pass

    return FileResponse(path=output_path, media_type="audio/wav", filename=output_path.name)


# ── Download ──────────────────────────────────────────────────────────────────

@router.get("/download/{job_id}")
async def download(
    job_id: str, job_manager: JobManager = Depends(lambda: router.job_manager)
) -> FileResponse:
    job = job_manager.get_job(job_id)

    # Try in-memory job first, then DB
    if not job:
        try:
            from app.db import get_db_session
            from app.models.db_models import Audiobook
            from sqlalchemy import select

            async with get_db_session() as session:
                result = await session.execute(
                    select(Audiobook).where(Audiobook.id == job_id)
                )
                ab = result.scalar_one_or_none()
                if ab and ab.output_path:
                    p = Path(ab.output_path)
                    if p.exists():
                        return FileResponse(path=p, media_type="audio/wav", filename=p.name)
        except Exception:
            pass
        raise HTTPException(status_code=404, detail="job_id not found")

    if job.status != "completed" or not job.output_path:
        raise HTTPException(status_code=422, detail="Job is not completed yet")

    output_path = Path(job.output_path)
    if not output_path.exists():
        raise HTTPException(status_code=404, detail="Output file not found")
    return FileResponse(path=output_path, media_type="audio/wav", filename=output_path.name)


# ── Engines ───────────────────────────────────────────────────────────────────

@router.get("/engines", response_model=list[EngineInfo])
async def list_engines(
    tts_provider: TTSProvider = Depends(lambda: router.tts_provider),
) -> list[EngineInfo]:
    """List all TTS engines with live status from the running registry."""
    # Get live status from the in-memory registry
    registry = getattr(tts_provider, "_registry", None)
    live_status: dict[str, str] = {}
    if registry is not None:
        live_status = registry.engine_statuses()

    engines = []
    for engine_name, meta in ENGINE_METADATA.items():
        engines.append(
            EngineInfo(
                name=engine_name,
                display_name=meta["display_name"],
                description=meta["description"],
                license=meta["license"],
                engine_type=meta["engine_type"],
                status=live_status.get(engine_name, "ready"),
                is_enabled=True,
            )
        )
    return engines


# ── Voices ────────────────────────────────────────────────────────────────────

@router.get("/voices", response_model=list[VoiceInfo])
async def list_voices() -> list[VoiceInfo]:
    """List all voices from database (falls back to static catalog if DB unavailable)."""
    try:
        from app.db import get_db_session
        from app.models.db_models import Voice as VoiceModel
        from sqlalchemy import select

        async with get_db_session() as session:
            result = await session.execute(select(VoiceModel).order_by(VoiceModel.engine_name, VoiceModel.name))
            rows = result.scalars().all()
            if rows:
                return [
                    VoiceInfo(
                        voice_id=v.voice_id,
                        name=v.name,
                        engine_name=v.engine_name,
                        gender=v.gender,
                        tone=v.tone,
                        language=v.language,
                        preview_url=f"/api/v1/preview?voice={v.voice_id}" if not v.preview_path else None,
                    )
                    for v in rows
                ]
    except Exception:
        pass

    # Static fallback
    return [
        VoiceInfo(
            voice_id=v["voice_id"],
            name=v["name"],
            engine_name=v["voice_id"].split(":")[0],
            gender=v.get("gender", "Neutral"),
            tone=v.get("tone", "Natural"),
            language=v.get("language", "en"),
            preview_url=f"/api/v1/preview?voice={v['voice_id']}",
        )
        for v in ALL_VOICES
    ]


# ── Library ───────────────────────────────────────────────────────────────────

@router.get("/library", response_model=LibraryResponse)
async def list_library() -> LibraryResponse:
    """Fetch all completed audiobooks from PostgreSQL."""
    try:
        from app.db import get_db_session
        from app.models.db_models import Audiobook
        from sqlalchemy import select

        async with get_db_session() as session:
            result = await session.execute(
                select(Audiobook).order_by(Audiobook.created_at.desc())
            )
            rows = result.scalars().all()
            books = [
                AudiobookRecord(
                    id=ab.id,
                    title=ab.title,
                    status=ab.status,
                    created_at=ab.created_at,
                    completed_at=ab.completed_at,
                    download_url=f"/api/v1/download/{ab.id}" if ab.status == "completed" else None,
                )
                for ab in rows
            ]
            return LibraryResponse(audiobooks=books, total=len(books))
    except Exception as e:
        import logging
        logging.getLogger(__name__).warning(f"Library DB query failed: {e}")
        return LibraryResponse(audiobooks=[], total=0)


@router.delete("/library/{audiobook_id}", status_code=204, response_model=None)
async def delete_audiobook(audiobook_id: str) -> None:
    """Delete an audiobook record and its audio file."""
    try:
        from app.db import get_db_session
        from app.models.db_models import Audiobook
        from sqlalchemy import select

        async with get_db_session() as session:
            result = await session.execute(
                select(Audiobook).where(Audiobook.id == audiobook_id)
            )
            ab = result.scalar_one_or_none()
            if not ab:
                raise HTTPException(status_code=404, detail="Audiobook not found")
            if ab.output_path:
                p = Path(ab.output_path)
                if p.exists():
                    p.unlink(missing_ok=True)
            await session.delete(ab)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# ── Edit Audiobook Title ────────────────────────────────────────────────────────

@router.patch("/library/{audiobook_id}", response_model=AudiobookRecord)
async def edit_audiobook_title(audiobook_id: str, payload: UpdateAudiobookRequest) -> AudiobookRecord:
    """Update the title of an existing audiobook."""
    try:
        from app.db import get_db_session
        from app.models.db_models import Audiobook
        from sqlalchemy import select

        async with get_db_session() as session:
            result = await session.execute(select(Audiobook).where(Audiobook.id == audiobook_id))
            ab = result.scalar_one_or_none()
            if not ab:
                raise HTTPException(status_code=404, detail="Audiobook not found")
            ab.title = payload.title
            await session.commit()
            return AudiobookRecord(
                id=ab.id,
                title=ab.title,
                status=ab.status,
                created_at=ab.created_at,
                completed_at=ab.completed_at,
                download_url=f"/api/v1/download/{ab.id}" if ab.status == "completed" else None,
            )
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# ── Health ────────────────────────────────────────────────────────────────────
@router.get("/health", response_model=HealthResponse)
async def health(
    tts_provider: TTSProvider = Depends(lambda: router.tts_provider),
) -> HealthResponse:
    ffmpeg_ready = shutil.which("ffmpeg") is not None

    db_ready = False
    try:
        from app.db import engine as db_engine
        from sqlalchemy import text
        async with db_engine.begin() as conn:
            await conn.execute(text("SELECT 1"))
        db_ready = True
    except Exception:
        pass

    return HealthResponse(
        status="ok",
        tts_engine="ready" if tts_provider else "unavailable",
        ffmpeg="ready" if ffmpeg_ready else "unavailable",
        database="ready" if db_ready else "unavailable",
    )
