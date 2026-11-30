# GramVaani Pilot Backend

Experimental pilot backend at `D:\GramVaani\pilot\backend` (separate from frozen sandbox).  
**Status:** `PILOT_UNVERIFIED`, `NOT_OFFICIAL`, sample reports only, **not submitted** to any government system, and **no government/gateway integration**.

## What this provides
- FastAPI app runnable on Windows with `uv`
- Real workflow: multipart audio upload -> ASR adapter -> transcript, plus client-provided transcript ingestion, re-extraction, clarification, explicit confirmation, sample report generation, draft save/export (JSON), feedback, evaluation summary
- Provider-independent ASR architecture (`app/providers/asr/`)
- Separate pilot config: `../config/pilot-fields.json` (illustrative, synthetic codes only)
- Separate SQLite DB (`pilot.db`, gitignored)
- Audio temp handling: uploads saved only to gitignored `.audio_tmp/` and deleted after transcription by default; **no real recordings stored without safeguards**

## Windows setup (uv)
Prerequisites: Python 3.11+ and [uv](https://docs.astral.sh/uv/).

```powershell
cd D:\GramVaani\pilot\backend
uv sync
# optional: install local faster-whisper support
# uv sync --extra asr-faster-whisper
copy .env.example .env  # optional; edit locally, never commit secrets
```

## Run
Use a port different from sandbox (sandbox uses 8000). Example:

```powershell
cd D:\GramVaani\pilot\backend
uv run uvicorn app.main:app --reload --port 8010
```

Health check: `GET http://127.0.0.1:8010/api/health`

## Test
```powershell
cd D:\GramVaani\pilot\backend
uv run pytest -q
```

## API surface (pilot)
- `GET /api/health`
- `GET /api/config/fields` (loads `../config/pilot-fields.json`)
- `GET /api/asr/capabilities` and `POST /api/asr/providers` - available ASR approaches, status/requirements, runtime notes
- `GET /api/asr/status?provider=faster_whisper` - runtime/model status (availability, loading/ready/error, device/compute/model, best-effort progress)
- `POST /api/asr/transcribe` (multipart: `audio`, `provider`, `language`, `consent_retain=false`, `retain_audio=false`) -> transcript/original_transcript/provider/confidence/segments/warnings, `simulated:false` for real paths
- `POST /api/transcribe/submit-text` - ingest browser-recognized transcript (preserves original)
- `POST /api/extract` - grounded extraction from transcript (`source_span` must be verbatim substring; unverifiable values dropped)
- `POST /api/clarify` - clarification questions for gaps/unanswered fields
- `POST /api/confirm` - requires `explicit_confirmation=true`, applies corrections/answers, validates, generates **experimental sample report** (PILOT_UNVERIFIED / NOT_OFFICIAL / NOT SUBMITTED), and saves draft
- `GET /api/drafts`, `POST /api/drafts`, `GET /api/drafts/{id}`, `GET /api/drafts/{id}/export.json`
- `POST /api/feedback`
- `GET /api/evaluation/summary` (reads local `../evaluation/results/*.json` if present)

## ASR approaches (investigated/supported)
No provider is chosen based on advertised accuracy (D-12). Accent/noise robustness for Telugu is **not guaranteed**; capabilities and limits are reported by `/api/asr/capabilities` and `/api/asr/status`.

1. **`browser` / `client_provided`**: Frontend performs recognition (e.g. Web Speech API where supported) and submits transcript via `/api/transcribe/submit-text`. Real end-to-end path when browser supports it; support/accuracy vary by browser/device/language.
2. **`faster_whisper`** (local server-side, first-class): Uses `faster-whisper` when installed. Default `FASTER_WHISPER_MODEL=small`, `FASTER_WHISPER_LANGUAGE=te`, `FASTER_WHISPER_DEVICE=auto` (CUDA if available else CPU), configurable compute type/beam/VAD/threads/workers/download root. Model is cached/reused in memory (not loaded per request). Runtime status exposed by `/api/asr/status`. May download models on first use and may require ffmpeg/PyAV codec support; missing deps/model/runtime failures return clear errors (no fake recognition). No accuracy claims without measured evidence.
3. **`cloud_http`** (configurable generic adapter): HTTP adapter for configured providers via env vars - `CLOUD_ASR_PROVIDER=google_stt|azure_speech|sarvam|generic` plus endpoint/key/project/region/language/timeout. If config/credentials are missing, returns clear configuration-required status; when configured it attempts provider HTTP transcription (no keys hardcoded).
4. **`manual` / `none`**: Fallback when no automated recognition is available/desired; user provides transcript manually (no fabricated recognition).

**Important:** Providers never fake successful recognition. Failures/unavailable states are reported explicitly.

## Audio handling and privacy
- Uploaded audio is written only to gitignored `pilot/backend/.audio_tmp/` and deleted after transcription attempt by default.
- `retain_audio` defaults to `false`; `consent_retain` is accepted for future use but **real recordings are not stored without safeguards** in this pilot implementation.
- No audio files are committed. No API keys/secrets are committed.

## Transcript/extraction/confirmation rules
- Original transcript is preserved; editable transcript can be re-extracted.
- Every extracted value must be grounded in an exact `source_span` (verbatim substring of transcript); unverifiable values are dropped.
- Clarification requested for missing/ambiguous information.
- Corrections allowed before confirmation.
- Explicit confirmation (`explicit_confirmation=true`) required to generate a sample report.
- Generated output is an **experimental sample report** labeled `PILOT_UNVERIFIED`, `NOT_OFFICIAL`, `NOT SUBMITTED` (no external/govt submission).

## Environment variables
See `.env.example` for CORS, DB/config/audio/evaluation paths, and ASR configuration. Do not commit `.env` or secrets.
