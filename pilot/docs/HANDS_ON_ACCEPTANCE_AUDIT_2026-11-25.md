# Hands-On Acceptance Audit & Stabilization Report

**Date:** 2026-11-25  
**Project:** GramVaani pilot (`D:\GramVaani`)  
**Phase:** Hands-On Acceptance, UX Audit, and Stabilization  
**Status:** **Conditionally accepted for local pilot stabilization (voice-first UI/workflow)** — with explicit blockers (physical microphone acceptance not executed; faster-whisper model unavailable locally; real Whisper inference not executed).  
**No deploy / no commit / no push.**

## 1. Audit scope

- Environment and implementation audit (backend/frontend startup, deps/config, faster-whisper preferred/fallback, runtime status, tests/reports, UI state consistency).
- Local application startup and health checks.
- Worker workflow audit (Home → Speak → Recording → Transcription → Transcript review → Extraction → Clarification → Report review → Voice/text correction → Explicit confirmation → Completion → History → Draft recovery).
- Microphone and recording acceptance (physical Chrome/mic where feasible).
- Whisper runtime readiness check (no model downloads).
- End-to-end functional testing (synthetic, non-identifying).
- Regression suites (backend/frontend/typecheck/build).
- Evidence-backed reporting.

## 2. Environment

| Item | Observed |
|---|---|
| OS | Windows 11 (win32) |
| Repo | `D:\GramVaani`, branch `main`, HEAD `ad6769d` (dirty working tree; pre-existing + current pilot changes; no commit/push) |
| Chrome | `158.0.8127.88` (`C:\Program Files\Google\Chrome\Application\chrome.exe`) |
| Python | `py -3` available; `faster_whisper 1.2.1`, `ctranslate2 4.8.2`, `psutil 7.2.2` in system Python (per prior/runtime checks) |
| ffmpeg | Present (`ffmpeg 7.1-essentials_build`) |
| CUDA (`ctranslate2`) | `cuda_device_count=0` |
| faster-whisper model cache | **Missing** `models--Systran--faster-whisper-small` in configured/common HF caches (no download attempted) |
| Backend (local) | `127.0.0.1:8010`, `/api/health` => `{"status":"ok","pilot":true,"sandbox":false}` |
| Frontend (local) | `localhost:3010`, Next.js 15.5.29 dev server started; home returned HTTP 200 |

## 3. Test methodology / evidence types

Evidence is labeled below as:

- **Automated tests** — pytest/Vitest/tsc/next build.
- **Headless browser tests** — Playwright (HeadlessChrome) screenshots/navigation/localStorage injection.
- **Actual Chrome testing** — not executed as a manual physical Chrome interaction in this run (Chrome installed; no human-operated physical mic session performed).
- **Physical microphone testing** — **not executed** (blocker; no simulated pass).
- **Actual Whisper inference** — **not executed** (model missing; no download; no fabricated inference).
- **Synthetic scenarios** — non-identifying transcripts/field values/localStorage/API payloads only.
- **Human observations** — agent review of UI states/screenshots/code behavior.

## 4. Route-by-route / workflow results

| Route/step | Evidence type | Result | Notes |
|---|---|---|---|
| `/` Home | Headless browser + human observation | **Pass** | Voice-first CTA, Telugu-first copy, clear pilot warning. Screenshot `01-home.png`. |
| `/speak` | Headless browser + human observation | **Pass (UI)** | Prominent mic, clear states, primary ASR selector defaults to faster-whisper when available/configured; browser/cloud/manual fallback options present. Screenshot `02-speak.png`. |
| Recording (physical mic) | Physical microphone testing | **Blocked** | Not executed; cannot fabricate. See §5. |
| Transcription (Whisper) | Actual Whisper inference | **Blocked** | Model missing locally; no download. See §6. |
| `/review` Transcript review | Headless browser + synthetic scenario | **Pass** | Editable transcript, clear copy, re-extract flow preserved. Screenshot `03-review.png`. |
| Extraction | Automated tests + synthetic API checks | **Pass** | Backend extract/clarify/confirm flow exercised; synthetic API checks returned expected safety behavior. |
| `/questions` Clarification | Headless browser + synthetic scenario | **Pass** | Focused question UI, voice/text answer controls present. Screenshot `04-questions.png`. |
| `/report` Review/correction/confirm | Headless browser + synthetic scenario + human observation | **Pass (UI/safety)** | Field review, per-field voice/text correction control, explicit confirmation checkbox, invalid-confirm messaging/draft behavior preserved. Screenshot `05-report.png`. |
| Explicit confirmation (invalid) | Automated tests + synthetic API | **Pass** | `explicit_confirmation=false` rejected (400). `explicit_confirmation=true` with invalid report saved as draft, `validation.valid=false`, `report.status=draft`, `confirmation.explicit_confirmation=false`. |
| Explicit confirmation (valid) | Synthetic API | **Pass** | Valid synthetic payload returned `validation.valid=true`, `report.status=confirmed_sample`, `confirmation.explicit_confirmation=true`. |
| `/done` Completion | Headless browser + synthetic scenario | **Pass** | Direct unconfirmed draft access shows draft/not-confirmed state (no confirmed success). Screenshot `07-done-unconfirmed-direct.png`. |
| `/history` | Headless browser | **Pass (UI loads)** | History page rendered. Screenshot `06-history.png`. |
| Draft recovery | Automated tests / existing behavior | **Pass (covered)** | Draft save/list/get/export covered by backend tests and prior behavior; no regression observed. |

## 5. Physical microphone acceptance

| Check | Evidence type | Result |
|---|---|---|
| Chrome installed | Environment check | **Pass** (Chrome 158.0.8127.88 present) |
| Physical mic permission/start/stop/playback/speech capture | Physical microphone testing | **NOT EXECUTED / BLOCKED** |

**Blocker:** Physical microphone acceptance requires a human-operated real microphone session in Chrome. This run did not perform a physical speech test and does not simulate one. No audio retained.

## 6. Whisper runtime results

| Check | Evidence type | Result |
|---|---|---|
| faster-whisper deps installed | Environment/runtime check | **Pass** (`faster_whisper`, `ctranslate2`, `psutil` present in system Python) |
| ffmpeg present | Environment check | **Pass** |
| CUDA device count | Runtime probe | `0` (CPU-only) |
| Model cache (`Systran/faster-whisper-small` / `small`) | Local cache check (no download) | **Missing / Blocked** |
| Actual Whisper inference | Actual Whisper inference | **NOT EXECUTED** — model unavailable; no network download attempted; no fabricated inference |
| Temp audio cleanup | Automated tests | **Pass** (`test_audio_upload_cleanup_and_mocked_provider`) |

Reference: `pilot/docs/ASR_RUNTIME_VALIDATION_2026-11-25.md`.

## 7. End-to-end functional testing (synthetic, non-identifying)

| Scenario | Evidence type | Result |
|---|---|---|
| Capabilities/status endpoints | Synthetic API | **Pass** (`/api/asr/capabilities` 4 providers; `/api/asr/status` returned providers; `faster_whisper` state `not_loaded`) |
| Submit-text → extract → clarify | Synthetic API | **Pass** (browser submit-text, extract, clarify responses returned) |
| Invalid explicit confirmation (`false`) | Synthetic API | **Pass** (400 with explicit_confirmation required) |
| Invalid report with `explicit_confirmation=true` | Synthetic API | **Pass** (saved as draft, not confirmed) |
| Valid explicit confirmation | Synthetic API | **Pass** (`confirmed_sample`, `explicit_confirmation=true`) |
| Direct `/done` with unconfirmed draft | Headless browser + synthetic localStorage | **Pass** (draft/not-confirmed UI shown) |
| Provider switching safeguards | Automated tests + API capability check | **Pass** (browser/manual/cloud/faster-whisper paths covered) |

## 8. Defects discovered / fixes applied

| ID | Defect | Evidence | Root cause | Fix | Status |
|---|---|---|---|---|---|
| A-01 | Garbled/non-clean worker UI copy in voice-first screens (from prior encoding artifacts) observed during implementation audit | Human observation/code review | Prior string encoding artifacts in worker pages | Rewrote affected worker screens with clean Telugu-first/simple copy during this phase (before final acceptance run) | **Fixed & re-verified** (tests/build/browser screenshots) |
| A-02 | Mixed Cyrillic/garbled token in `/speak` help text (`підтвердించవచ్చు`) | Code scan (`Select-String` for Cyrillic) + source read | Encoding/copy artifact in voice-first speak page | Replaced with clean Telugu text: `నిర్ధారించవచ్చు` in `pilot/frontend/app/(worker)/speak/page.tsx` | **Fixed & re-verified** (frontend tests 20 passed, typecheck pass, build pass) |

No other new in-scope reproducible functional defect requiring code change was found during this acceptance run. No unrelated redesign performed.

## 9. Regression results

**Baseline (requested):** Backend 25 passed; Frontend 20 passed; Typecheck passed; Production build passed.

| Check | Result |
|---|---|
| Backend test suite (`cd pilot/backend && py -3 -m pytest -q`) | **25 passed** |
| Frontend test suite (`cd pilot/frontend && npm run -s test`) | **20 passed** (3 files) |
| Type checking (`cd pilot/frontend && npm run -s typecheck`) | **Pass** |
| Production build (`cd pilot/frontend && npm run -s build`) | **Pass** (Next.js 15.5.29, 21/21 static pages) |

No regressions against baseline.

## 10. Screenshots (synthetic UI captures, unreviewed)

Stored under `pilot/docs/screenshots/acceptance-audit-2026-11-25/` (untracked, synthetic UI states):

- `01-home.png`
- `02-speak.png`
- `03-review.png`
- `04-questions.png`
- `05-report.png`
- `06-history.png`
- `07-done-unconfirmed-direct.png`

## 11. Remaining blockers

1. **Physical microphone acceptance not executed** — requires human-operated real Chrome microphone test; no simulation performed.
2. **faster-whisper model unavailable locally** (`small`/`Systran/faster-whisper-small` not cached). Real local Whisper inference not executed; no model download performed.
3. **Real Telugu ASR accuracy / code-mixing / number accuracy / correction effort unmeasured** — requires consented evaluation corpus and approved protocol (D-12).
4. **Browser SpeechRecognition behavior** varies by browser/device; voice correction depends on support (text fallback present).

## 12. Overall acceptance decision

**Conditionally accepted for local pilot stabilization (voice-first workflow/UI + safety safeguards).**

Accepted evidence: automated regressions pass, local app startup/health pass, headless browser route audit pass, synthetic end-to-end API safety checks pass, explicit confirmation/draft-not-confirmed safeguards pass.

Not accepted/blocked: physical microphone acceptance; actual Whisper inference on real model; real-world accuracy/impact claims. These remain explicit blockers, not passed tests.
