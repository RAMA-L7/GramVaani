# ASR Whisper Setup (faster-whisper, Pilot)

**Status:** Experimental pilot integration. **Not official, not submitted, no government integration.**  
**Constraints:** no external data transmission by default, no recordings retained, synthetic/non-identifying data for testing, explicit confirmation remains mandatory.

## What is integrated

The pilot backend now exposes a first-class local `faster-whisper` ASR provider alongside existing providers:

| Provider ID | Mode | Notes |
|---|---|---|
| `browser` | client/browser | Browser Web Speech API transcript ingestion. Server does not recognize uploaded audio in this mode. |
| `faster_whisper` | server/local | Local faster-whisper transcription from uploaded audio. Optional dependency/model. |
| `cloud_http` | server/cloud | Generic HTTP adapter (Google/Azure/Sarvam/generic). Requires explicit config/credentials. |
| `manual` | manual | No ASR; transcript typed/edited by user. |

Provider selection is available in the worker Speak UI (`/speak`). Capabilities/status endpoints:
- `GET /api/asr/capabilities` (or `POST /api/asr/providers`)
- `GET /api/asr/status?provider=faster_whisper`

## Install

From `pilot/backend`:

```powershell
uv sync --extra asr-faster-whisper
# or: pip install -e ".[asr-faster-whisper]"
```

`ffmpeg` is recommended for robust browser audio decoding (webm/opus). faster-whisper uses PyAV (bundled FFmpeg libs) for decoding, but codec coverage can vary by platform/build. On Windows, install ffmpeg and ensure it is on PATH if decode errors occur.

## Configuration (`pilot/backend/.env`)

Copy `pilot/backend/.env.example` to `.env` and adjust as needed.

| Variable | Default | Purpose |
|---|---|---|
| `FASTER_WHISPER_MODEL` | `small` | Model size/name/path. Start with `small`. |
| `FASTER_WHISPER_DEVICE` | `auto` | `auto`, `cpu`, or `cuda`. `auto` uses CUDA if available, else CPU. |
| `FASTER_WHISPER_COMPUTE_TYPE` | `auto`/default | e.g. `int8`, `float16`, `int8_float16`, `float32`. Auto picks supported type. |
| `FASTER_WHISPER_DOWNLOAD_ROOT` | empty | Optional model/cache directory. |
| `FASTER_WHISPER_LANGUAGE` | `te` | Default language; pilot uses Telugu (`te`/`te-IN`). |
| `FASTER_WHISPER_CPU_THREADS` | `0` | CTranslate2 CPU threads (0 = library default). |
| `FASTER_WHISPER_NUM_WORKERS` | `1` | CTranslate2 workers. |
| `FASTER_WHISPER_BEAM_SIZE` | `5` | Decoding beam size. |
| `FASTER_WHISPER_VAD_FILTER` | `true` | Enable VAD filtering. |
| `FASTER_WHISPER_WARMUP_ON_STARTUP` | `false` | Best-effort background model warmup; never blocks startup. |
| `PILOT_RETAIN_AUDIO_DEFAULT` | `false` | Keep false. Pilot backend deletes temp upload after processing. |

## Runtime behavior

- **Reusable model loading:** model is cached in memory by config key; it is not loaded per request.
- **Device/compute fallback:** if CUDA is requested but unavailable/incompatible, provider falls back to CPU with explicit warning/status metadata where possible.
- **Download/init status:** `/api/asr/status` reports `state` (`unavailable`, `not_loaded`, `loading`, `downloading`, `ready`, `error`), message, model/device/compute details. Progress may be indeterminate.
- **No fake recognition:** missing deps/config/model failures return clear errors; no fabricated transcript.
- **No audio retention:** uploaded audio is written to `PILOT_AUDIO_TMP` and deleted in `finally`. `retain_audio` requests are warned and not retained by backend.
- **Safeguards preserved:** transcript remains editable; grounded extraction/clarification/validation/explicit confirmation still required before sample report confirmation.

## Quick verification

```powershell
# Backend
cd D:\GramVaani\pilot\backend
uv run uvicorn app.main:app --host 127.0.0.1 --port 8010

# Check capabilities/status
curl http://127.0.0.1:8010/api/asr/capabilities
curl http://127.0.0.1:8010/api/asr/status?provider=faster_whisper
```

Frontend:

```powershell
cd D:\GramVaani\pilot\frontend
npm install
npm run dev
```

Open `/speak`, select **Local Whisper (server-side)**, record synthetic/non-identifying audio, transcribe, review/edit transcript, and continue through confirmation flow.

## Limitations

- Real Telugu ASR accuracy is **not measured** in this repo without a consented evaluation corpus. Do not claim accuracy improvements.
- First model load/download can be slow and may require network access for model files unless pre-downloaded.
- GPU support depends on CTranslate2/CUDA/cuDNN compatibility. CPU fallback is supported but slower.
- Browser-recorded webm/opus decoding depends on PyAV/ffmpeg codec availability.
- Web Speech comparison cannot be fully automated headlessly; browser transcript capture remains a manual/consented evaluation path.
