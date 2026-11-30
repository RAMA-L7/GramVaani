# Demo Scenarios — Multiple Synthetic Examples

**Purpose:** give the walkthrough video several clean, non-identifying examples instead of one.  
**Rule:** all text below is synthetic. No real speech, no participant data, no retained audio.  
**How to load:** open `http://localhost:3010/research/scenarios`, choose a card, click **Load into worker flow (Review)**. Or paste the transcript directly into `/review`.

---

## Example 1 — Clear Telugu daily report (normal)

**Transcript (paste into `/review`):**

```text
ఈ రోజు 20 మంది పిల్లలు వచ్చారు. మధ్యాహ్న భోజనం పెట్టాము. ప్రీ స్కూల్ కార్యకలాపాలు చేశారు.
```

**Expected demo behavior:**
- `children_present` extracted as `20`.
- Activity extracted as `pre_school` / nutrition where matched.
- Few or no clarification questions.
- Confirm → valid sample report.

**Narration:**
> “Here is a clear Telugu report. The worker speaks once; the system prepares structured fields for review.”

---

## Example 2 — Telugu + English code-mixed

**Transcript:**

```text
Today centre SYN-PILOT-C001 లో 18 children present. Meal served అయింది, meal count 18. Activity pre_school మరియు nutrition.
```

**Expected demo behavior:**
- Mixed language is handled by the same flow.
- Numbers (`18`) and activity labels are extracted.
- Worker still reviews and confirms; no accuracy claim.

**Narration:**
> “Workers can mix Telugu and English naturally. The flow still returns an editable draft for review, not a final answer.”

---

## Example 3 — Missing / ambiguous information

**Transcript:**

```text
ఈ రోజు కొంత మంది పిల్లలు వచ్చారు. భోజనం పెట్టాము. కార్యకలాపం గురించి చెప్పలేదు.
```

**Expected demo behavior:**
- `children_present` is uncertain → focused clarification question.
- Activity is missing → focused clarification question.
- No value is invented.
- After answering via voice or text, confirm succeeds.

**Narration:**
> “When information is missing or unclear, the app asks a short question. It does not guess numbers, names or dates.”

---

## Example 4 — Combined activity label (enum normalization fix)

**Transcript:**

```text
ఈ రోజు 20 మంది పిల్లలు వచ్చారు. హెల్త్ చెక్ అండ్ న్యూట్రిషన్ జరిగాయి. మీల్స్ కౌంట్ 20.
```

**Expected demo behavior:**
- Combined phrase `హెల్త్ చెక్ అండ్ న్యూట్రిషన్` is mapped to `health_check` + `nutrition`.
- Activity checkboxes auto-select both options.
- Explicit confirmation succeeds.

**Narration:**
> “A combined activity phrase is mapped to valid pilot options during review. The worker can see and change the selection before confirming.”

---

## Demo: multiple records in Reporting History

The History page currently shows **6 synthetic local records** across three dates:

- 4 `Completed (sample)` records
- 1 `Draft`
- 1 `Corrected`

Statuses are grouped by date (2026-11-28, 2026-11-29, 2026-11-30). All records use
`SYN-PILOT-W001 / SYN-PILOT-C001` and are labeled local sample/draft — not official, not submitted.

To re-seed after `docker compose down -v`, run:

```bash
py -3 pilot/scripts/seed_demo_history.py
```

The script only writes synthetic records through the local API. It stores no audio and no personal data.

**Narration:**
> “History shows several local sample records across dates and states — completed samples, a draft, and a corrected draft. These are synthetic records for demonstration only.”

## Suggested ordering in the video

1. Example 1 — normal flow (full walkthrough).
2. Example 3 — clarification, to show that nothing is fabricated.
3. Example 4 — enum correction, to show the verified fix.
4. Example 2 — code-mixing, if time permits.

Keep the closing limitation slide unchanged: real Whisper inference, microphone acceptance and field accuracy are **not measured**.
