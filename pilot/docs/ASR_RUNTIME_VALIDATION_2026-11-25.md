# ASR Runtime Validation Report (Local Whisper / faster-whisper)

**Date:** 2026-11-25  
**Repo:** `D:\GramVaani` (pilot track only)  
**Scope:** Local faster-whisper runtime validation on target Windows environment. **No network model downloads. No audio retained. No sandbox/config/report-fields.json changes. No deploy/commit/push.**

## Executive status

| Area | Status | Notes |
|---|---|---|
| Runtime/environment audit | **Completed** | Dependencies present in system Python; pilot backend venv lacks `faster_whisper` (see blockers/notes). |
| Local model availability (no download) | **BLOCKED / MISSING** | `Systran/faster-whisper-small` (alias `small`) not found in configured/common HF caches. **Inference not executed.** |
| Real Whisper inference validation | **NOT EXECUTED (blocked)** | Stopped safely per constraint: model files unavailable; no network download attempted. |
| Temp audio cleanup / failure handling | **Verified by automated tests** | Existing mocked tests pass; no real audio retained. |
| Provider switching / safeguards | **Verified by automated tests** | Browser/manual/cloud_http regression tests pass; confirmation safeguards unchanged. |
| Regression suites / typecheck / build | **PASS** | Backend 25 passed; frontend 19 passed; typecheck pass; production build pass. |

## 1) Runtime/environment audit

### Observed environment

| Item | Observed value |
|---|---|
| OS | Windows 11 (win32, 10.0.26200) |
| CPU | Intel64 Family 6 Model 140 Stepping 1, 8 logical CPUs |
| Python (system launcher) | `py -3` / Python 3.11.0 (backend tests) and Python 3.10.11 observed by benchmark script environment probe |
| `faster_whisper` (system Python) | Installed (`1.2.1`) |
| `ctranslate2` (system Python) | Installed (`4.8.2`) |
| `psutil` (system Python) | Installed (`7.2.2`) |
| `ffmpeg` | Installed (`ffmpeg version 7.1-essentials_build`, gcc 14.2.0) |
| CUDA device count (`ctranslate2`) | `0` |
| CPU supported compute types (`ctranslate2`) | `float32, int16, int8_float32, int8` |
| GPU supported compute types | Not applicable (no CUDA device detected) |

### Relevant env/config

- Process env observed: `HF_HOME` and `HUGGINGFACE_HUB_CACHE` were set to an external local cache path; no `FASTER_WHISPER_*` process env vars were set.
- Pilot config defaults (`pilot/backend/.env.example`): `FASTER_WHISPER_MODEL=small`, `FASTER_WHISPER_DEVICE=cpu` (supports `auto/cpu/cuda`), `FASTER_WHISPER_COMPUTE_TYPE=int8` (auto picks supported type), `FASTER_WHISPER_LANGUAGE=te`, `FASTER_WHISPER_DOWNLOAD_ROOT=` (empty), `FASTER_WHISPER_CPU_THREADS=0`, `FASTER_WHISPER_NUM_WORKERS=1`, `FASTER_WHISPER_BEAM_SIZE=5`, `FASTER_WHISPER_VAD_FILTER=true`, `FASTER_WHISPER_WARMUP_ON_STARTUP=false`.
- `PILOT_RETAIN_AUDIO_DEFAULT=false`.

### Local model cache check (no download)

Checked configured HF cache and common default cache locations for `models--Systran--faster-whisper-small` (and faster-whisper variants):

| Location | Result |
|---|---|
| Configured `HUGGINGFACE_HUB_CACHE` hub path | **Present, but no faster-whisper model entries found** (other unrelated model caches present) |
| `C:\Users\<user>\.cache\huggingface\hub` | Missing/not present |
| `C:\Users\<user>\AppData\Local\huggingface\hub` | Missing/not present |
| `D:\GramVaani\pilot\backend\models` | Missing |
| `D:\GramVaani\pilot\models` | Missing |

**Exact requirement:** a pre-cached local model for `Systran/faster-whisper-small` (faster-whisper alias `small`), available in the active Hugging Face hub cache or `FASTER_WHISPER_DOWNLOAD_ROOT`, compatible with `local_files_only` / no-network execution.

## 2) Whisper inference validation (blocked)

### Attempted safe validation

Command (no download allowed):

```powershell
py -3 pilot/scripts/benchmark_whisper_pipeline.py --run-whisper --local-files-only --model small --device cpu --compute-type int8 --language te --out pilot/evaluation/results/whisper-pipeline-local-smoke.local.json
```

Observed result (factual):

- `ran: false`
- `reason: "model load failed: Cannot find an appropriate cached snapshot folder for the specified revision on the local disk and outgoing traffic has been disabled. To enable repo look-ups and downloads online, pass 'local_files_only=False' as input."`
- `cuda_device_count: 0`
- `cpu_compute_types: ["float32","int16","int8_float32","int8"]`
- `load_seconds: 3.5498` (failed load attempt; not successful model initialization)
- `audio_retained: false`
- Synthetic WAV only (2.0s, 16kHz tone). Not speech; no quality/accuracy evaluated.

### Stop decision

**Stopped inference validation safely.** Model files unavailable locally; automatic/network download was not attempted. No inference results fabricated.

## 3) Measurements (available evidence)

| Metric | Value | Evidence |
|---|---:|---|
| Model initialization time (successful) | **N/A - blocked** | Model not cached locally |
| Transcription latency | **N/A - blocked** | No successful inference |
| RTF | **N/A - blocked** | No successful inference |
| CPU/RAM usage during successful inference | **N/A - blocked** | No successful inference |
| Device | CPU-only available (`cuda_device_count=0`) | ctranslate2 probe via benchmark script |
| Compute type capability | CPU supports `float32,int16,int8_float32,int8` | ctranslate2 probe via benchmark script |
| Runtime status endpoint behavior | **Covered by tests** | `test_asr_faster_whisper.py` status/provider tests; capabilities include runtime/status |
| Temp audio cleanup | **Pass (automated test)** | `test_api.py::test_audio_upload_cleanup_and_mocked_provider` |
| Failure handling (missing dep/empty transcript/unconfigured cloud/browser audio/manual) | **Pass (automated tests)** | `test_api.py`, `test_asr_faster_whisper.py` |

## 4) Provider switching / safeguards

Verified by automated regression tests:

- Browser provider: audio transcribe rejected with submit-text/browser guidance; client transcript submit path works.
- Manual provider: audio transcribe rejected with clear manual instruction (no fake recognition).
- Cloud HTTP: unconfigured returns 503 with config-required detail.
- faster-whisper: capability/status/error behavior covered by mocked unit tests (missing dependency 503, empty transcript 422, device/compute fallback, cache reuse, runtime status endpoint).
- Confirmation/validation safeguards: explicit confirmation required (boolean true), invalid confirm saved as draft/not confirmed, sample report labels preserved.

## 5) Regression suites / build

| Check | Command | Result |
|---|---|---|
| Backend full regression | `cd pilot/backend && py -3 -m pytest -q` | **PASS - 25 passed** |
| Targeted ASR/API tests | `cd pilot/backend && py -3 -m pytest tests/test_asr_faster_whisper.py tests/test_api.py -q` | **PASS - 17 passed** |
| Frontend tests | `cd pilot/frontend && npm run -s test` | **PASS - 3 files, 19 tests passed** |
| Frontend typecheck | `cd pilot/frontend && npm run -s typecheck` | **PASS** |
| Frontend production build | `cd pilot/frontend && npm run -s build` | **PASS - Next.js 15.5.29, 21/21 static pages** |

Warnings: Vite CJS Node API deprecation warning during frontend tests (non-failing).

## 6) Safety/compliance checks

- No model downloads performed.
- No audio retained by validation script; synthetic temp WAV deleted (`audio_retained=false`).
- No recordings uploaded/transmitted externally by validation.
- No sandbox or `config/report-fields.json` modified.
- No deploy/commit/push performed.
- No Telugu accuracy claim made (no valid reference transcript/evaluation run).

## 7) Blockers

1. **Missing local faster-whisper model cache** for `Systran/faster-whisper-small` (`small`) in configured/common HF caches. This blocks real inference validation under the no-download constraint.
2. **Pilot backend venv does not include `faster_whisper`** (system Python does). Runtime validation should use the intended backend environment after installing optional deps locally from approved artifacts/index policy, or run in an environment where both deps and model cache are present.
3. **No consented/synthetic Telugu speech ground-truth corpus in-repo** for accuracy measurement. Even with inference, WER/CER/number accuracy/correction effort cannot be claimed without a valid reference transcript and approved evaluation protocol.

## 8) Recommended next step

1. Stage the `Systran/faster-whisper-small` CTranslate2 model into the configured HF hub cache (or set `FASTER_WHISPER_DOWNLOAD_ROOT` to a pre-populated local directory) using an approved offline/artifact transfer process; **do not download during restricted validation**.
2. Re-run the safe local smoke: `py -3 pilot/scripts/benchmark_whisper_pipeline.py --run-whisper --local-files-only --model small --device cpu --compute-type int8 --language te` and record load/transcribe/RTF/RAM/CPU.
3. For real Telugu validation, use only synthetic/non-identifying or explicitly consented audio with known reference transcripts; measure WER/CER, number accuracy, latency, resource use, and correction effort before making any accuracy claim.
4. If targeting GPU, validate on a CUDA-capable machine with compatible CTranslate2/cuDNN and record device/compute type/fallback behavior.