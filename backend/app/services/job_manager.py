from __future__ import annotations

from datetime import datetime, timezone
from threading import Lock

from app.models.job import Job


class JobManager:
    def __init__(self) -> None:
        self._jobs: dict[str, Job] = {}
        self._lock = Lock()

    def create_job(self, job_id: str) -> Job:
        with self._lock:
            job = Job(job_id=job_id, status="queued")
            self._jobs[job_id] = job
            return job

    def get_job(self, job_id: str) -> Job | None:
        with self._lock:
            return self._jobs.get(job_id)

    def update_job(self, job_id: str, **updates: object) -> Job | None:
        with self._lock:
            job = self._jobs.get(job_id)
            if not job:
                return None

            for key, value in updates.items():
                if hasattr(job, key):
                    setattr(job, key, value)

            if updates.get("status") in {"completed", "error"}:
                job.completed_at = datetime.now(timezone.utc)

            return job
