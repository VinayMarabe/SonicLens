from app.services.job_manager import JobManager


def test_job_lifecycle() -> None:
    manager = JobManager()
    job = manager.create_job("abc")
    assert job.status == "queued"

    updated = manager.update_job("abc", status="processing", progress_percent=25)
    assert updated is not None
    assert updated.status == "processing"
    assert updated.progress_percent == 25
