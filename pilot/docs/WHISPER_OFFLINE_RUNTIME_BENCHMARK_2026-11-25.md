# Whisper Offline Runtime Benchmark & Validation

**Date:** 2026-11-25  
**Project:** GramVaani pilot (`D:\GramVaani`)  
**Phase:** Offline Whisper Model Provisioning, Runtime Validation, and Benchmarking  
**Overall status:** **BLOCKED ON MODEL PROVISIONING** (safe discovery/integration/regression completed; actual inference/benchmark/real-speech validation not executed)

## 1. Executive summary

- **Model discovery:** `Systran/faster-whisper-small` (`FASTER_WHISPER_MODEL=small`) was **not found** in configured/common Hugging Face caches or project-local model directories. No partial whisper-small snapshot was found in searched caches.
- **No-network compliance:** A local-files-only load probe failed with the expected offline-cache-miss error. A small safety fix was applied to the faster-whisper provider to default to `local_files_only=true` (configurable via `FASTER_WHISPER_LOCAL_FILES_ONLY`) to prevent accidental network/model download during pilot validation.
- **Actual inference:** **Not executed** (model missing). No fabricated audio, no fabricated transcript, no fabricated benchmark.
- **Integration/regression:** Existing ASR provider integration, status/capability routes, audio cleanup, and confirmation safeguards were audited. Backend/frontend/typecheck/build regressions pass at baseline.
- **Conclusion:** Runtime validation cannot be marked PASS until a verified local model snapshot is staged offline and actual inference is executed.

## 2. Environment and dependency versions

| Item | Observed |
|---|---|
| OS | Windows-10-10.0.26200-SP0 |
| CPU | Intel64 Family 6 Model 140 Stepping 1, GenuineIntel |
| Logical CPUs | 8 |
| RAM (total) | 15.79 GB |
| RAM (available at probe) | 2.93 GB (varies by runtime) |
| Disk (C: free) | ~4.45 GB |
| Disk (D: free) | ~93.64 GB |
| Python | 3.10.11 |
| faster-whisper | 1.2.1 |
| ctranslate2 | 4.8.2 |
| psutil | 7.2.2 |
| torch (installed, not required for faster-whisper CTranslate2 path) | 2.14.1+cpu |
| ffmpeg | 7.1-essentials_build-www.gyan.dev |
| ctranslate2 CUDA device count | 0 (CPU-only expected) |
| Chrome (for UI acceptance context) | 158.0.8127.88 |

## 3. Model discovery results

### Searched locations

| Location | Result |
|---|---|
| `$env:HF_HOME` | `D:\Deepseek\private-ai-doc-assistant\.hfcache` (exists; no whisper-small model) |
| `$env:HUGGINGFACE_HUB_CACHE` | `D:\Deepseek\private-ai-doc-assistant\.hfcache\hub` (exists; contains `models--facebook--dino-vitb16`, `models--sentence-transformers--all-MiniLM-L6-v2`, `models--stabilityai--TripoSR`; no whisper) |
| `$env:HF_HUB_CACHE` | same as above |
| `C:\Users\91846\.cache\huggingface\hub` | missing |
| `D:\GramVaani\.cache` | missing |
| `D:\GramVaani\models` | missing |
| `D:\GramVaani\pilot\models` | missing |
| `D:\GramVaani\pilot\backend\models` | missing |
| Recursive pattern `*whisper*small*` in HF hub cache | no matches |

### Target model

- Requested/configured: `Systran/faster-whisper-small` (provider alias `small`)
- Expected runtime: CPU, `int8` compute type, CUDA unavailable
- **Availability:** **MISSING**

## 4. Model availability and integrity

| Check | Result |
|---|---|
| Model snapshot present | **No** |
| Required CTranslate2/faster-whisper files verified | **No** (model absent) |
| Partial/incomplete download detected | No whisper-small artifacts found in searched caches |
| Integrity/checksum verification | **Not possible** (no staged artifact) |

### Local-files-only load probe (evidence; not inference)

Command executed (no network, no download):

```python
from faster_whisper import WhisperModel
WhisperModel('small', device='cpu', compute_type='int8', local_files_only=True)
```

Observed error:

```text
Cannot find an appropriate cached snapshot folder for the specified revision on the local disk and outgoing traffic has been disabled. To enable repo look-ups and downloads online, pass 'local_files_only=False' as input.
```

This confirms model absence and that local-files-only behavior blocks network fallback.

## 5. Offline model provisioning guide (BLOCKED step)

> **Do not download during this phase.** Stage the model through an approved offline/artifact process only.

### Expected staging options

1. **Hugging Face hub cache snapshot (preferred for faster-whisper default resolution):**  
   Place the complete `Systran/faster-whisper-small` snapshot under the active HF hub cache as `models--Systran--faster-whisper-small/snapshots/<revision>/...` with required refs/metadata files, or stage into a controlled cache and set `HF_HOME`/`HUGGINGFACE_HUB_CACHE` appropriately for the pilot runtime.
2. **Local directory via `FASTER_WHISPER_DOWNLOAD_ROOT` / model path:**  
   Stage the complete model directory in an approved local path and configure `FASTER_WHISPER_MODEL` to the local directory path (or use `FASTER_WHISPER_DOWNLOAD_ROOT` with a compatible cache layout). Verify with `local_files_only=true`.

### Expected files (verify against trusted artifact; do not guess)

A valid CTranslate2 faster-whisper model snapshot typically includes files such as:

- `config.json`
- `model.bin`
- `tokenizer.json`
- `vocabulary.txt` or `vocabulary.json` (depending on model/export)
- `preprocessor_config.json` (where provided)

**Verification before use:** confirm the artifact is the complete, trusted `Systran/faster-whisper-small` snapshot; verify checksums/signature from the approved offline source; confirm file permissions/readability; confirm no partial download markers; test load with `local_files_only=true` and no network.

### Pilot safety config

Add to pilot env only for local validation (do not commit secrets; do not enable network download):

```env
FASTER_WHISPER_MODEL=small
FASTER_WHISPER_DEVICE=cpu
FASTER_WHISPER_COMPUTE_TYPE=int8
FASTER_WHISPER_LOCAL_FILES_ONLY=true
# Optional: FASTER_WHISPER_DOWNLOAD_ROOT=D:\path\to\approved\cache
```

## 6. Actual inference results

**Not executed.** Blocked by missing local model. No network access attempted. No audio retained. No fabricated transcript.

| Check | Status |
|---|---|
| Model initialization | Blocked (model missing) |
| Model loaded into memory | Blocked |
| Audio accepted | Not run |
| Transcription completed | Not run |
| Telugu text returned | Not run |
| Language detection/config verified | Not run |
| Output returned to GramVaani | Not run (API path exists; prior mocked tests pass) |
| Error handling | Code path inspected; local-files-only probe returned clear error |
| Temporary audio removed | Covered by automated tests; no inference temp audio created in this run |

## 7. Performance measurements

**Not measured** (actual inference did not run). No fabricated RTF/latency/RAM/CPU numbers.

| Metric | Value |
|---|---|
| Model load time | BLOCKED |
| Audio duration | BLOCKED |
| Transcription time | BLOCKED |
| RTF = transcription time / audio duration | BLOCKED |
| Peak/observed memory during inference | BLOCKED |
| CPU utilization during inference | BLOCKED |
| Transcription output | BLOCKED |

## 8. Telugu observations

**Not executed.** No operator-provided real speech samples were processed in this no-network, model-missing run. No Telugu ASR accuracy/WER/CER/entity/correction-effort claims made.

## 9. Integration test results

| Area | Evidence | Result |
|---|---|---|
| ASR provider selection | Code audit + automated tests | Pass (faster-whisper/browser/cloud/manual present) |
| Runtime/status endpoints | Prior acceptance run + code audit | Pass (status/capabilities exposed; `local_files_only` now surfaced in runtime settings) |
| Model loading state | Local probe | Clear error on missing model; no network fallback when `local_files_only=true` |
| Recording submission/transcription/review/edit/extraction/clarification/report/explicit confirmation | Automated regressions + prior headless audit | Pass (no workflow regression observed) |
| Error fallback/manual text fallback | Code audit + tests | Pass |
| Temporary audio cleanup | `test_audio_upload_cleanup_and_mocked_provider` | Pass |
| No-retention behavior | Code audit | Pass (temp upload deleted in finally) |

## 10. Defects and fixes

| ID | Defect/Risk | Evidence | Fix | Verification |
|---|---|---|---|---|
| W-01 | faster-whisper provider could attempt model download/network access on missing model (default behavior), conflicting with no-network pilot constraint | Code audit: `WhisperModel(...)` called without `local_files_only`; capability note said "May download..." | Added `FASTER_WHISPER_LOCAL_FILES_ONLY` (default `true`), passed `local_files_only` to `WhisperModel`, updated status/capability notes, added env example entries, added test assertion for `local_files_only=True` | Backend pytest 25 passed |

No unrelated refactoring performed.

## 11. Regression results

**Baseline:** Backend 25 passed; Frontend 20 passed; Typecheck passed; Production build passed.

| Check | Result |
|---|---|
| Backend (`cd pilot/backend && py -3 -m pytest -q`) | **25 passed** |
| Frontend (`cd pilot/frontend && npm run -s test`) | **20 passed** (3 files) |
| Typecheck (`cd pilot/frontend && npm run -s typecheck`) | **Pass** |
| Production build (`cd pilot/frontend && npm run -s build`) | **Pass** |

## 12. Limitations

- No actual faster-whisper inference executed; model unavailable locally.
- No real speech testing; no Telugu/code-mixing/number/name accuracy observations.
- No benchmark measurements (load time, RTF, memory, CPU during inference).
- CPU-only environment; CUDA unavailable.
- Available RAM at probe was low (~2.93 GB); actual model load/inference memory should be measured during real run.
- Results do not imply field readiness, ASR accuracy, or production suitability.

## 13. Next actions

1. Stage approved offline `Systran/faster-whisper-small` snapshot (complete, checksum-verified) into controlled cache or `FASTER_WHISPER_DOWNLOAD_ROOT`.
2. Re-run local-files-only load probe; confirm initialization succeeds with `FASTER_WHISPER_LOCAL_FILES_ONLY=true`.
3. Run actual local inference smoke test with operator-provided, non-sensitive Telugu audio; delete temp audio; record model load, transcription time, RTF, CPU/RAM.
4. Run integration smoke through GramVaani API/UI with synthetic/operator-provided non-sensitive audio; verify transcript review/edit/extraction/clarification/explicit confirmation.
5. Only after consented evaluation corpus/protocol: measure WER/CER/entity/correction-effort (separate phase; D-12).
