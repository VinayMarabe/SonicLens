"""
Database connection layer.
Uses SQLAlchemy async engine with asyncpg for PostgreSQL.
"""
from __future__ import annotations

import os
from contextlib import asynccontextmanager
from typing import AsyncGenerator

from sqlalchemy.ext.asyncio import (
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)
from sqlalchemy.orm import DeclarativeBase

# Build the async DSN from env or fall back to the project default.
# Sync (psycopg2) form:  postgresql://...
# Async (asyncpg) form:  postgresql+asyncpg://...
_RAW_URL = os.getenv(
    "DATABASE_URL",
    "postgresql://postgres:MarVin123@localhost:5433/audiobook_db",
)

# Convert sync URL to asyncpg if needed
if _RAW_URL.startswith("postgresql://") and "+asyncpg" not in _RAW_URL:
    DATABASE_URL = _RAW_URL.replace("postgresql://", "postgresql+asyncpg://", 1)
elif _RAW_URL.startswith("postgres://"):
    DATABASE_URL = _RAW_URL.replace("postgres://", "postgresql+asyncpg://", 1)
else:
    DATABASE_URL = _RAW_URL


engine = create_async_engine(
    DATABASE_URL,
    echo=False,
    pool_pre_ping=True,
    pool_size=5,
    max_overflow=10,
)

AsyncSessionLocal = async_sessionmaker(
    bind=engine,
    class_=AsyncSession,
    expire_on_commit=False,
)


class Base(DeclarativeBase):
    pass


@asynccontextmanager
async def get_db_session() -> AsyncGenerator[AsyncSession, None]:
    """Async context-manager that yields a DB session."""
    async with AsyncSessionLocal() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise
