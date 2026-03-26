# API Spec (Week 1 MVP)

Base path: `/api/v1`

- `POST /upload` : Upload `.txt` and receive `file_id`
- `POST /generate` : Start async generation from `text` or `file_id`
- `GET /status/{job_id}` : Poll status
- `GET /download/{job_id}` : Download final WAV
- `GET /health` : Readiness checks
