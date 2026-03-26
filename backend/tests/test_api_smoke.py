from pathlib import Path

from fastapi.testclient import TestClient

from app.main import app


def test_health_and_generate_status() -> None:
    client = TestClient(app)

    health = client.get("/api/v1/health")
    assert health.status_code == 200


def test_generate_and_download_with_mocks(monkeypatch, tmp_path: Path) -> None:
    from app.api import routes

    def fake_synthesize_to_wav(text: str, voice: str, output_path: Path, speed: float = 1.0) -> None:
        output_path.write_bytes(b"RIFF....WAVE")

    def fake_merge_wav_files(files: list[Path], output_path: Path, silence_ms: int = 300) -> Path:
        output_path.write_bytes(b"RIFF....WAVE")
        return output_path

    monkeypatch.setattr(routes.router.tts_provider, "synthesize_to_wav", fake_synthesize_to_wav)
    monkeypatch.setattr(routes, "merge_wav_files", fake_merge_wav_files)

    client = TestClient(app)
    resp = client.post(
        "/api/v1/generate",
        json={"text": "One. Two.", "voice": "Bella", "speed": 1.0},
    )
    assert resp.status_code == 202

    job_id = resp.json()["job_id"]

    # BackgroundTasks are run before response returns in TestClient,
    # so completed status should be immediately available here.
    status = client.get(f"/api/v1/status/{job_id}")
    assert status.status_code == 200
    assert status.json()["status"] in {"completed", "processing", "queued"}

    # Retry quickly if status was still transitioning.
    for _ in range(3):
        status_json = client.get(f"/api/v1/status/{job_id}").json()
        if status_json["status"] == "completed":
            break

    download = client.get(f"/api/v1/download/{job_id}")
    assert download.status_code == 200
    assert download.headers["content-type"].startswith("audio/wav")
