"""
init_db.py — Run this once to:
  1. Create the 'audiobook_db' PostgreSQL database (if it doesn't exist)
  2. Create all ORM tables inside it
  3. Seed tts_engines and voices tables with the 5 supported engines

Usage:
    cd d:\project\multi-voice-audiobook\backend
    python init_db.py
"""
from __future__ import annotations

import asyncio
import sys

import psycopg2  # sync driver for DB creation


# ── 1. Create database if missing ────────────────────────────────────────────
def create_database_if_missing() -> None:
    """Connect to the 'postgres' system database and create audiobook_db."""
    conn_params = {
        "host": "localhost",
        "port": 5433,
        "user": "postgres",
        "password": "MarVin123",
        "dbname": "postgres",  # connect to default db first
    }
    try:
        conn = psycopg2.connect(**conn_params)
        conn.autocommit = True
        cur = conn.cursor()
        cur.execute("SELECT 1 FROM pg_database WHERE datname='audiobook_db'")
        exists = cur.fetchone()
        if not exists:
            cur.execute("CREATE DATABASE audiobook_db")
            print("✅ Created database: audiobook_db")
        else:
            print("ℹ️  Database 'audiobook_db' already exists.")
        cur.close()
        conn.close()
    except Exception as e:
        print(f"❌ Could not connect to PostgreSQL: {e}")
        print("   Make sure PostgreSQL is running on localhost:5433")
        sys.exit(1)


# ── 2. Create tables & seed data ─────────────────────────────────────────────
async def create_tables_and_seed() -> None:
    import os
    os.environ.setdefault(
        "DATABASE_URL",
        "postgresql://postgres:MarVin123@localhost:5433/audiobook_db",
    )

    # Import after env is set so db.py picks up the right URL
    from app.db import Base, engine
    from app.models.db_models import TTSEngine, Voice
    from app.services.tts_engine import ENGINE_METADATA, ALL_VOICES
    from sqlalchemy.ext.asyncio import AsyncSession
    from sqlalchemy import select

    # Create all tables
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    print("✅ All tables created (or already existed).")

    # Seed engines + voices
    async with AsyncSession(engine) as session:
        engine_count = 0
        voice_count = 0

        for engine_name, meta in ENGINE_METADATA.items():
            result = await session.execute(
                select(TTSEngine).where(TTSEngine.name == engine_name)
            )
            existing = result.scalar_one_or_none()
            if not existing:
                db_engine = TTSEngine(
                    name=engine_name,
                    display_name=meta["display_name"],
                    description=meta["description"],
                    license=meta["license"],
                    engine_type=meta["engine_type"],
                    status="ready",
                    is_enabled=True,
                )
                session.add(db_engine)
                engine_count += 1

        await session.flush()  # persist engines before adding voices

        for voice_data in ALL_VOICES:
            result = await session.execute(
                select(Voice).where(Voice.voice_id == voice_data["voice_id"])
            )
            existing = result.scalar_one_or_none()
            if not existing:
                engine_prefix = voice_data["voice_id"].split(":")[0]
                v = Voice(
                    voice_id=voice_data["voice_id"],
                    name=voice_data["name"],
                    engine_name=engine_prefix,
                    gender=voice_data.get("gender", "Neutral"),
                    tone=voice_data.get("tone", "Natural"),
                    language=voice_data.get("language", "en"),
                )
                session.add(v)
                voice_count += 1

        await session.commit()
        print(f"✅ Seeded {engine_count} engines, {voice_count} voices.")
        print(f"   (Skipped already-existing records.)")

    await engine.dispose()


# ── Entry point ───────────────────────────────────────────────────────────────
if __name__ == "__main__":
    print("=" * 55)
    print("  Multi-Voice Audiobook — Database Initialisation")
    print("=" * 55)
    create_database_if_missing()
    asyncio.run(create_tables_and_seed())
    print("\n🎉 Done! Your audiobook_db is ready.")
