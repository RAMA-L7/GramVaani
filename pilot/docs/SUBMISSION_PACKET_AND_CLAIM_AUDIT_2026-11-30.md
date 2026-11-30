# Submission Packet + Claim-by-Claim Audit (Round 2)

**Date:** 2026-11-30  
**Purpose:** ready-to-paste submission text and an honest audit of every public claim against repository evidence.

---

## A. Claim-by-claim audit

| Claim (where used) | Evidence in repo | Verdict | Action taken |
|---|---|---|---|
| "Voice-first flow: Speak → Review → Clarify → Report → Done" | `pilot/frontend/app/(worker)/{speak,review,questions,report,done}/page.tsx`; `pilot/docs/VOICE_FIRST_WORKFLOW_2026-11-25.md` | Supported | None |
| "faster-whisper is primary when available; browser/cloud/manual fallbacks" | `pilot/frontend/lib/asr.ts` (`pickDefaultAsrProvider`), `pilot/backend/app/providers/asr/faster_whisper.py` | Supported | None |
| "No model download / network fallback" | `FASTER_WHISPER_LOCAL_FILES_ONLY=true` default; passed to `WhisperModel(local_files_only=...)`; env examples | Supported | None |
| "Runtime status available" | `/api/asr/status`, `get_runtime_status()` in faster_whisper provider | Supported | None |
| "Transcript is editable source of truth" | `/review` patches workflow and clears stale extraction/confirmation | Supported | None |
| "Grounded extraction; no fabricated values" | `pilot/backend/app/pipeline/extract.py`, rules provider; gaps/ambiguities flow | Supported | None |
| "Explicit confirmation mandatory; invalid reports stay drafts" | `/api/confirm` rejects non-`true`; invalid validation forces `status=draft` and `explicit_confirmation=false`; frontend guards | Supported | None |
| "No audio retention" | `_handle_audio_transcribe` deletes temp file in `finally`; `PILOT_RETAIN_AUDIO_DEFAULT=false` | Supported | None |
| "Enum correction for combined Telugu labels" | `config.normalize_enum_value`, `assemble._coerce`, regression tests | Supported | Fixed and tested |
| "Backend 28 / frontend 20 tests; typecheck + build pass" | pytest 28 passed, Vitest 20 passed, `tsc --noEmit`, `next build` | Supported | Deck/script counts corrected from 25 to 28 |
| "Paper registers 51–82 min/day; app entry 13–24 min/day" | `research/RESEARCH_SYNTHESIS.md` lines 20–21, 88–89 with cited studies | Supported as desk research | Keep wording "desk study", not field measurement |
| "Zero completed field sessions; observation not authorized" | README status table; `research/instruments/OUTSTANDING_BLOCKER_REGISTER.md` | Supported | None |
| "No government integration / submission / compatibility claim" | D-10/D-11/D-12, README, sample labels | Supported | None |
| "No real Whisper inference; no Telugu accuracy claims" | `pilot/docs/WHISPER_OFFLINE_RUNTIME_BENCHMARK_2026-11-25.md` (model missing) | Supported | None |
| "Physical microphone acceptance not executed" | `research/instruments/OUTSTANDING_BLOCKER_REGISTER.md` TECH-01; acceptance audit | Supported | None |
| "Public deck live" | https://rama-l7.github.io/GramVaani/ HTTP 200 | Supported | Deck HTML on `gh-pages` refreshed after count fix |
| "`docker compose up --build` works on fresh clone" | Verified 2026-11-30 in Ubuntu WSL2 with Docker Engine 29.1.3 / Compose v5.8.1; build, health, frontend, API flow, persistence, no-download scan all passed | Supported | Docs updated with observed results |
| "Live app deployed" | Not deployed | **False — do not claim** | README says deck only, live app not deployed |

**Audit result:** no unsupported claim remains in the deck, README or video script. Docker execution was verified in WSL2 on 2026-11-30; the result is recorded in `pilot/docs/SUBMISSION_EXECUTION_STATUS_2026-11-30.md`.

---

## B. Ready-to-paste submission text

**Project name**
> GramVaani

**One-line description**
> A Telugu-first, voice-first reporting prototype that turns natural speech into a reviewable sample report for Anganwadi work — with explicit worker confirmation and no government integration.

**Problem**
> Anganwadi workers record daily activities in paper registers and digital apps. Desk research in our repo cites roughly 51–82 minutes/day for register work and 13–24 minutes/day for app entry. Our original assumption that app entry was the main burden was not supported. Long-form Telugu typing may be a friction point, but we have not observed a real workflow yet.

**Solution**
> The worker speaks naturally. Speech is transcribed by a local faster-whisper path when available, with browser, cloud and manual fallbacks. The worker reviews and edits the transcript, answers only focused clarification questions, corrects fields by voice or text, and explicitly confirms before a sample report is saved. No values are invented and no recording is retained.

**What we built**
> Voice-first worker flow (Speak → Review → Clarify → Report → Done); reusable local ASR provider with runtime status and no-download default; grounded rule-based extraction and clarification; field-level voice/text correction; strict explicit confirmation; local draft/history/export; Docker Compose startup; README environment documentation.

**Links**
> Repository: https://github.com/RAMA-L7/GramVaani  
> Idea deck: https://rama-l7.github.io/GramVaani/  
> Walkthrough video: TBD — add public YouTube URL after upload  
> Quick start: `docker compose up --build` → http://localhost:3010

**Evidence**
> Backend 28 pytest tests, frontend 20 Vitest tests, TypeScript typecheck and Next.js production build pass. Local app verified on ports 8010/3010. Docker Compose verified in Ubuntu WSL2: build, health, frontend, API flow, draft persistence after restart, and no model download. Synthetic end-to-end API checks covered invalid confirmation, draft fallback and valid confirmation. Reports: `pilot/docs/HANDS_ON_ACCEPTANCE_AUDIT_2026-11-25.md`, `pilot/docs/WHISPER_OFFLINE_RUNTIME_BENCHMARK_2026-11-25.md`, `pilot/docs/SUBMISSION_EXECUTION_STATUS_2026-11-30.md`.

**Limitations (paste as-is)**
> Experimental research prototype. No field validation, no participant data, no retained audio, no government integration, no official compatibility or submission. Real Whisper inference was not run because the local model was unavailable and downloads were blocked. Physical microphone acceptance and Telugu ASR accuracy are unmeasured. Voice-first is a hypothesis, not a proven reduction in workload.

**Tech stack**
> Next.js 15 / React 19 / TypeScript; FastAPI / Pydantic / SQLite; faster-whisper + CTranslate2 (CPU, int8); Docker Compose.

**Team**
> Rama (GitHub: RAMA-L7)

---

## C. Docker log review guide (paste logs to me)

Expected success signatures:

```text
backend health: {"status":"ok","pilot":true,"sandbox":false}
frontend:      HTTP 200 on http://localhost:3010
backend logs:  no model download lines; FASTER_WHISPER_LOCAL_FILES_ONLY=true
draft check:   GET /api/drafts/<id> returns saved draft after restart
```

Failure signatures to look for:

| Log line | Meaning |
|---|---|
| `Cannot find an appropriate cached snapshot folder...` | Expected if model not staged; provider must fall back, not download |
| `Downloading`/`downloading model` | Safety failure — `local_files_only` not applied |
| `CORS` / `blocked by CORS policy` | `PILOT_CORS_ORIGINS` mismatch |
| `Cannot reach pilot backend` in browser | `NEXT_PUBLIC_API_BASE` wrong or backend not healthy |
| `no such table` | Volume/DB initialization issue |
| `pnpm install --frozen-lockfile` failure | Lockfile/package.json mismatch |

Paste `docker compose up --build` output and the health/frontend/draft results, and I will verify them line by line.
