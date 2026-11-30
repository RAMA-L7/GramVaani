# GramVaani — Video Walkthrough Script & Storyboard

**Target length:** 4–5 minutes. **Audience:** hackathon reviewers.  
**Recording rule:** use only the operator's own non-identifying synthetic speech, or synthetic text injected locally. No participant data, no beneficiary/child information, no government credentials, no real recordings retained.  
**Publishing:** record/upload yourself as a public YouTube link; add the link to the README and submission form.

**Optional narration audio (generated TTS, not human):** recommended natural voice tracks are `pilot/docs/narration/video-walkthrough-main-gtts.mp3` (core script) and `video-walkthrough-full-gtts.mp3` (core + optional fallback lines + multi-example lines). Regenerate with `pilot/scripts/generate_narration_gtts.py`. Older, more robotic Windows SAPI tracks are also present. Preview all tracks at `http://127.0.0.1:8765/preview.html`. If used, label the narration as text-to-speech in the video description.

**Honesty rule:** say "experimental", "sample", "not official", and "not submitted" exactly where the script says so. Do not say the system is field-validated, accurate, or integrated with any government system.

---

## Shot list

### 0:00–0:25 — Title and honest framing
**Visual:** Browser at `http://localhost:3010`, Home screen. Slow zoom on the mic button.
**Narration:**
> "GramVaani is a Telugu-first, voice-first reporting prototype for Anganwadi work. It is an experimental research tool. It produces local sample reports only — nothing here is official, submitted, or connected to any government system."

**On-screen text:** `Experimental · Not official · Not submitted · Synthetic data only`

---

### 0:25–0:55 — Problem and evidence boundary
**Visual:** Show `research/RESEARCH_SYNTHESIS.md` or the deck slide 2 briefly, then back to app.
**Narration:**
> "Our desk research points to total documentation burden — paper registers around 51 to 82 minutes a day and app entry around 13 to 24. The original idea that app entry was the main problem was not supported. We have not observed a real workflow yet, so voice is still a hypothesis."

---

### 0:55–1:35 — Start the voice-first flow
**Visual:** Click "మాట్లాడండి" → Speak screen. Point at mic, status chip, provider options (expand "Speech recognition options" briefly).
**Narration:**
> "The worker starts with one button and speaks naturally. There are no fields to fill first. Local faster-whisper is the preferred provider when its model is staged; browser speech, cloud HTTP and manual entry remain fallbacks. Runtime status is visible, and model downloads are blocked."

**Note:** If the model is not staged in your recording environment, say so explicitly:
> "In this recording the Whisper model is not staged, so I am using the browser fallback. No inference accuracy is being claimed."

---

### 1:35–2:10 — Recording states
**Visual:** Start recording; show recording indicator and timer; stop. Show processing state, then the transcript on Review.
**Narration:**
> "Recording gives clear start, processing and stop states. The transcript comes back for review — and this is the critical design point: the transcript, not the raw audio, becomes the editable source of truth."

**Safe fallback:** If physical mic is unavailable, inject a synthetic transcript into the workflow via the browser console and say: "Synthetic transcript used for flow demonstration only."

Use synthetic content such as:
`ఈ రోజు 20 మంది పిల్లలు వచ్చారు. హెల్త్ చెక్ అండ్ న్యూట్రిషన్ జరిగాయి. మీల్స్ కౌంట్ 20.`

---

### 2:10–2:45 — Transcript correction + extraction
**Visual:** Edit one token in the transcript, click Continue. Show extraction result and clarification screen.
**Narration:**
> "The worker can correct speech-recognition mistakes, including numbers, names and dates. Only then do we extract fields. The extractor never invents values: missing or ambiguous items become short follow-up questions."

---

### 2:45–3:20 — Clarification + field correction
**Visual:** Answer a clarification by voice or text. On Report, show field-level correction and the Activity checkboxes (fixed enum values).
**Narration:**
> "Questions are focused on what is missing or unclear. On the review screen, any field can be corrected by typing or by voice, without restarting. Activity options are explicit choices, so free-form or combined labels are mapped to valid pilot options or left for the worker to choose."

---

### 3:20–3:55 — Explicit confirmation and result
**Visual:** Show an invalid confirmation attempt first (no checkbox → error), then tick confirmation and submit → Done screen → save draft / export JSON.
**Narration:**
> "Explicit confirmation is mandatory. Without it, the report stays a draft and is never shown as confirmed. With it, the sample report is completed, saved locally, and can be exported. There is no submission anywhere."

---

### 3:55–4:30 — Evidence and limits (close)
**Visual:** Show terminal with test summary (28 backend, 20 frontend, typecheck/build pass), then deck limitations slide.
**Narration:**
> "Automated tests and the local build pass. Real Whisper inference, physical microphone acceptance, Telugu accuracy and field impact are not measured — those are the next gates. The repo is honest about that, and the deck describes only what is actually built."

**On-screen text:** `Voice-first is a hypothesis. Evidence comes before claims.`

---

## Optional extended demo: multiple examples

If you want to show more than one example, use the four synthetic scenarios in
`pilot/docs/DEMO_SCENARIOS_2026-11-30.md`. Load each one from
`http://localhost:3010/research/scenarios` → **Load into worker flow (Review)**, then run the flow.

Suggested short additions after the main walkthrough:

| Extra shot | Transcript to load | Narration |
|---|---|---|
| 4:30–4:55 | Example 1 — clear Telugu | "A clear Telugu report becomes structured fields for review." |
| 4:55–5:20 | Example 3 — missing/ambiguous | "When details are unclear, the app asks a focused question instead of guessing." |
| 5:20–5:45 | Example 4 — combined activity label | "A combined activity phrase maps to valid options, visible as checkboxes before confirmation." |
| 5:45–6:10 | Example 2 — Telugu + English | "Workers can mix languages; the result is still an editable draft for review." |

Keep the final limitation slide after these. Do not claim accuracy or impact for any example.

## Recording checklist

- [ ] Chrome on Windows 11; note version in description (observed locally: 158.0.8127.88).
- [ ] Use synthetic/non-identifying speech only.
- [ ] No real participant audio; no retained recordings.
- [ ] Do not show private evidence, consent forms, notes, DB contents or secrets.
- [ ] Keep screenshots unreviewed/local until a human checks them.
- [ ] Add the public YouTube URL to README and submission form after upload.
- [ ] Mention the repo: `https://github.com/RAMA-L7/GramVaani`
