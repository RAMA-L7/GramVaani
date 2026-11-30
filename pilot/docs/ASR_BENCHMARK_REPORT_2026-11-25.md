# ASR Benchmark Report (Whisper Integration)

**Date:** 2026-11-25  
**Project:** GramVaani pilot (`D:\GramVaani\pilot`)  
**Status:** Experimental. **No accuracy improvement claimed.**  
**Data policy:** synthetic/non-identifying data only; no external data transmission; no recordings retained.

## Scope

This report covers the local faster-whisper integration and the available automated/regression checks in this workspace. It does **not** claim real Telugu ASR accuracy, code-mixing accuracy, or field workload reduction.

## What was executed

| Check | Result | Evidence |
|---|---|---|
| Backend tests (full pilot backend) | **25 passed** | `cd pilot/backend && py -3 -m pytest -q` |
| Frontend unit tests | **19 passed** (3 files) | `cd pilot/frontend && npm run -s test` |
| Frontend TypeScript typecheck | **Pass** | `cd pilot/frontend && npm run -s typecheck` |
| Frontend production build | **Pass** (Next.js 15.5.29, 21/21 static pages) | `cd pilot/frontend && npm run -s build` |
| faster-whisper provider unit tests (mocked) | Included in backend pass | `pilot/backend/tests/test_asr_faster_whisper.py` |

## Comparison: Whisper vs existing Web Speech

| Dimension | Browser Web Speech (`browser`) | Local faster-whisper (`faster_whisper`) | This run |
|---|---|---|---|
| Execution location | Client browser | Server/local process | Verified by code/tests |
| Identical synthetic audio automated comparison | Not practical headlessly in this environment | Possible with local model + audio fixtures | **Not run** (no automated browser Web Speech run) |
| Natural Telugu speech quality | Unmeasured | Unmeasured | **Not measured** (no consented corpus) |
| Telugu-English code mixing | Unmeasured | Unmeasured | **Not measured** |
| Number/terminology accuracy | Unmeasured | Unmeasured | **Not measured** |
| Latency | Environment/browser dependent | Hardware/model dependent | **Not benchmarked end-to-end on real model here** |
| Resource usage | Browser/device dependent | CPU/GPU/RAM dependent | **Not measured** |
| Correction effort | Requires user study/consented workflow measurement | Requires user study/consented workflow measurement | **Not measured** |

## Synthetic/automated evidence (what is supported)

- Provider capabilities/status endpoints include `faster_whisper` and runtime/status fields.
- Provider switching/regression tests cover browser/manual/cloud_http behavior and faster-whisper mocked behavior.
- Audio upload temp files are cleaned up; `retained_audio=False`; retention request only warns.
- Confirmation remains strict boolean true; invalid confirm becomes draft/not confirmed.
- Frontend provider selection UI builds and typechecks; ASR helper tests pass.

## Limitations (important)

- **No real speech evaluation run.** Real Telugu, code-mixed, noisy, and number-heavy audio accuracy requires a consented, appropriately approved evaluation corpus (D-12). This was not executed.
- **No browser Web Speech vs Whisper identical-audio accuracy benchmark executed.** Web Speech is browser/client-dependent and not automatable in this headless environment.
- **No end-to-end faster-whisper model latency/resource benchmark executed in this run.** `faster_whisper` package is installed in the environment, but running real model download/inference was not performed as part of this automated pass; hardware-dependent results would be non-generalizable and first-run download may violate "no unnecessary external access" expectations.
- **WER/CER/number accuracy/correction effort:** not measured on real audio. Synthetic transcript fixtures in `pilot/evaluation/fixtures` are transcript-based checks only and do not represent real-world ASR accuracy.

## Recommended next benchmark (consented/synthetic-safe)

1. **Pipeline smoke (synthetic, no speech claims):** generate synthetic WAV files, run faster-whisper transcribe, record load time, first/steady-state latency, RTF, CPU/RAM, decode errors, and cleanup behavior.
2. **Browser comparison (manual, consented/synthetic):** capture identical audio clips and browser Web Speech transcripts in Chrome; run same clips through faster-whisper; compute WER/CER/number accuracy/correction effort only on approved data.
3. **Telugu/code-mixing set:** include natural Telugu, Telugu-English code-mixing, numbers, and Anganwadi terminology; report confidence intervals and per-category metrics.
4. **Publish evidence:** store only non-sensitive metrics/artifacts; no raw audio recordings committed.
