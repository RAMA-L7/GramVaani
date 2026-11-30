# Voice-First Worker Workflow (Pilot)

**Date:** 2026-11-25  
**Status:** Experimental pilot. Not official, not submitted, no government integration.  
**Data:** Synthetic/non-identifying data only for testing. No recordings retained.

## Objective

Make voice the primary interaction for Anganwadi reporting. Workers can speak naturally instead of filling every field manually. Speech is transcribed, structured into report fields, clarified when needed, reviewed, and explicitly confirmed before saving.

## Implemented flow

1. **Speak (`/speak`)** — prominent microphone, clear recording/processing/listening states. Primary ASR: local faster-whisper when available/configured; Browser Web Speech, Cloud HTTP, and Manual remain secondary/fallback options.
2. **Review (`/review`)** — transcript is editable source of truth. Worker can correct speech recognition errors before extraction.
3. **Clarify (`/questions`)** — focused follow-up questions only for missing/ambiguous fields. Answers supported by voice or text.
4. **Confirm (`/report`)** — concise report review, per-field text/voice correction, explicit confirmation checkbox required. Invalid confirmation is saved as draft/not confirmed.
5. **Done (`/done`)** — confirmed sample or draft state clearly labeled. Export/save available; no official submission.

## Safeguards preserved

- Explicit confirmation required (`explicit_confirmation===true`) before confirmed sample report.
- Invalid/non-confirmed responses remain editable drafts; no `/done` success state for invalid confirmation.
- No fabricated field values: extraction is grounded/rule-based; uncertain/missing values trigger clarification/review.
- Transcript review/edit remains available.
- Draft/history/export local behavior preserved.
- No recordings retained by backend default; temp audio cleaned after processing.
- Experimental/sample labels preserved (`not official`, `not submitted`).

## ASR behavior

- **Primary:** `faster_whisper` (local server-side) when available/configured.
- **Fallback/secondary:** `browser` (Web Speech), `cloud_http` (configured only), `manual`.
- Telugu (`te-IN`/`te`) primary; Telugu-English code-mixed input may work but is not accuracy-claimed.
- ASR errors/uncertainty shown clearly; worker can retry, switch provider, or edit manually.

## Known limitations

- Real Telugu ASR accuracy, code-mixing accuracy, number/name/date accuracy, and correction-effort reduction are **not measured** without a consented evaluation corpus.
- Local Whisper inference requires model/dependencies/hardware; in restricted validation, model may be unavailable.
- Browser Web Speech depends on browser/device support.
- Rule-based extraction can miss or misinterpret natural speech; worker review/confirmation is mandatory.
- Not field-validated, not officially compatible, not production-deployed.