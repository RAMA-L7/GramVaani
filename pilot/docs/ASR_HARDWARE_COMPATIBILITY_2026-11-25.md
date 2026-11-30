# ASR Hardware/Resource Compatibility Report (faster-whisper)

**Date:** 2026-11-25  
**Scope:** GramVaani pilot local faster-whisper integration (`pilot/backend/app/providers/asr/faster_whisper.py`).  
**Status:** Experimental. No accuracy claims. No recordings retained. Synthetic/non-identifying test data only.

## Environment observed (this run)

| Item | Value |
|---|---|
| OS | Windows 11 (win32) |
| Python | 3.11.0 (pilot backend venv) |
| `faster_whisper` package installed | Yes (detected by `importlib.util.find_spec`) |
| `ffmpeg` available | Yes (`ffmpeg version 7.1-essentials_build`) |
| GPU/CUDA runtime benchmark | **Not executed** in this run (no real model load/transcription benchmark executed here; hardware-specific). |
| Real Telugu audio benchmark | **Not executed** (requires consented corpus; D-12). |

## Compatibility design

| Area | Behavior | Evidence/code |
|---|---|---|
| Device selection | `FASTER_WHISPER_DEVICE=auto` resolves to CUDA when available, else CPU. Explicit `cuda` falls back to CPU when unavailable/incompatible with warning/status detail. | `pilot/backend/app/providers/asr/faster_whisper.py` (`_resolve_device`, `_resolve_compute_type`, runtime status) |
| Compute type | Auto-selects supported compute type via `ctranslate2.get_supported_compute_types` when available; conservative fallback otherwise. | `faster_whisper.py` |
| Model reuse | Module-level cache keyed by model/device/compute/download/threads/workers; no per-request model load. | `faster_whisper.py` model cache lock/helpers |
| Init/download state | In-memory status: `unavailable/not_loaded/loading/downloading/ready/error`, with message/progress (best-effort/indeterminate). | `faster_whisper.py`, `GET /api/asr/status` |
| Audio cleanup | Temp upload deleted in `finally`; `retained_audio=False`. | `pilot/backend/app/api/routes.py` |
| Fallback UX | Frontend shows provider runtime/status and blocks unavailable/not-ready server providers with clear messages. | `pilot/frontend/app/(worker)/speak/page.tsx`, `pilot/frontend/lib/asr.ts` |

## Expected resource characteristics (guidance, not measured claims)

| Model | Typical use | Resource note |
|---|---|---|
| `tiny/base` | Low-resource smoke tests | Lower memory/latency, lower expected quality. |
| `small` (default) | Pilot default | Balanced starting point; still needs local measurement. |
| `medium/large-v3` | Higher quality attempts | Much higher CPU/GPU RAM and latency; not default. |

**CTranslate2/faster-whisper notes:** CPU `int8` is usually a good starting point; CUDA commonly uses `float16`/`int8_float16` where supported. Actual performance depends on hardware, drivers, audio length, beam size, VAD, and concurrency.

## Risks / limitations

- **No GPU benchmark evidence in this environment.** CUDA compatibility must be validated on target hardware.
- **First-run download latency:** model download/init can take significant time; predownload/warmup recommended.
- **Webm/opus decode variability:** PyAV bundles FFmpeg libs, but codec support can vary; `ffmpeg` fallback may be needed in some deployments.
- **Concurrency:** ASR transcription is CPU/GPU-bound; production deployment should limit concurrent transcriptions.
- **Cancellation:** in-process transcription is not hard-cancellable once running in worker thread.
- **Telugu/code-mixing accuracy unknown:** not measured; requires consented evaluation corpus.

## Recommended next step

Run a target-hardware smoke benchmark with synthetic/non-identifying audio and, separately, a consented Telugu/code-mixed evaluation corpus: record model load time, first/steady-state latency, RTF, CPU/RAM/GPU memory, decode failures, and correction effort. Do not publish accuracy claims without that evidence.
