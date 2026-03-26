# Multi-Voice Audiobook

Turn raw text into dynamic, multi-character audiobooks with a modern React frontend and a FastAPI backend.

This project supports multiple TTS engines (local + API), character voice mapping, async generation jobs, and a PostgreSQL-powered audiobook library.

## UI Preview

### Home / Narrative Studio

![Narrative Studio](./SS/soniclens.png)

### Library

![Library](./SS/library.png)

### Voice Arsenal

![Voice Arsenal](./SS/voices.png)

## Demo Script + Audio

Source text file: [SS/Demo.txt](./SS/Demo.txt)

Demo audio file: [SS/Demo.wav](./SS/Demo.wav)

<audio controls src="./SS/Demo.wav">
  Your browser does not support the audio element.
</audio>

### Demo Script

```text
Narrator:
The rain tapped gently against the windows of the old inn. Inside, four travelers gathered around a flickering lantern, each with their own story to tell.

Elena (calm, thoughtful):
"I never imagined we'd all meet here tonight. Fate has a strange way of weaving paths together."

Marcus (deep, confident):
"Or perhaps it isn't fate at all. Perhaps someone wanted us here, at this exact moment."

Taro (quick, energetic):
"Hah! You sound like one of those mystery novels. Still, I can't deny the air feels... different."

Lydia (soft, cautious):
"Different, yes. Almost heavy. As if the lantern itself is watching us."

Narrator:
The flame flickered, casting long shadows across the wooden walls. Silence fell, broken only by the storm outside.

Elena:
"Tell me, Marcus, why did you come to this inn? Surely not for the weather."

Marcus:
"I came seeking answers. There are whispers of a hidden book, one that reveals truths best left forgotten."

Taro (laughing):
"Forgotten truths? Sounds like treasure hunting to me. Count me in!"

Lydia (hesitant):
"Treasure or curse... sometimes they are the same."

Narrator:
The lantern glowed brighter, as if feeding on their words. And so, the night began with four voices, four destinies, and one secret waiting to be uncovered.
```

## Features

- Multi-engine TTS support with engine metadata and health visibility
  - Kokoro-82M (local)
  - Chatterbox (local)
  - XTTS-v2 (local)
  - Bark (local)
  - Fish Speech (API)
- Character-aware script processing and speaker detection
- Async generation workflow: upload or paste text -> generate -> poll status -> download WAV
- Voice preview endpoint for quick per-voice checks
- PostgreSQL-backed audiobook library
- React dashboard with Home, Library, Voices, and Settings panels

## Project Structure

```text
multi-voice-audiobook/
|- audiobook-frontend/    # React + Vite UI
|- backend/               # FastAPI service + TTS orchestration
|  |- app/
|  |  |- api/             # Routes and schemas
|  |  |- models/          # SQLAlchemy models
|  |  |- services/        # TTS engines, text processing, mixing, jobs
|  |- docs/API_SPEC.md
|  |- init_db.py
|- SS/                    # Demo assets used in this README
```

## Backend Setup (Windows PowerShell)

### 1) Create and activate virtual environment

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

### 2) Configure environment variables (recommended)

```powershell
$env:DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@localhost:5433/audiobook_db"
$env:GEMINI_API_KEY="your_gemini_key_optional"
$env:FISH_SPEECH_API_KEY="your_fish_speech_key_optional"
```

### 3) Initialize database tables and seed data

```powershell
python init_db.py
```

### 4) Run API server

```powershell
uvicorn app.main:app --reload
```

Backend is available at:

- API root: http://127.0.0.1:8000/
- OpenAPI docs: http://127.0.0.1:8000/docs

## Frontend Setup

```powershell
cd audiobook-frontend
npm install
npm run dev
```

Frontend default dev URL: http://127.0.0.1:5173/

## API Endpoints

Base path: `/api/v1`

- `POST /upload` -> upload `.txt` or `.pdf`, returns `file_id`
- `POST /detect-speakers` -> detect cast from text or `file_id`
- `POST /generate` -> queue audiobook generation job
- `GET /status/{job_id}` -> poll progress/status
- `GET /download/{job_id}` -> fetch completed WAV
- `GET /preview?voice=...` -> on-demand voice sample WAV
- `GET /engines` -> list engine metadata + live status
- `GET /voices` -> list voice catalog
- `GET /library` -> list persisted audiobooks
- `GET /health` -> health checks

## Quick API Flow

1. Upload a file with `POST /api/v1/upload` (or skip and send direct text).
2. Optionally detect speakers with `POST /api/v1/detect-speakers`.
3. Start generation with `POST /api/v1/generate`.
4. Poll `GET /api/v1/status/{job_id}` until `completed`.
5. Download from `GET /api/v1/download/{job_id}`.

## Tech Stack

- Frontend: React, Vite, ESLint
- Backend: FastAPI, Pydantic, SQLAlchemy, Uvicorn
- Audio/TTS: kokoro-onnx, onnxruntime, Bark, pyttsx3 fallback, Fish Speech API
- Database: PostgreSQL + asyncpg

## Notes

- Some TTS engines depend on your local environment and model availability.
- For API-backed voice generation, set `FISH_SPEECH_API_KEY`.
- If optional external services are unavailable, local fallbacks and heuristics are used where possible.
