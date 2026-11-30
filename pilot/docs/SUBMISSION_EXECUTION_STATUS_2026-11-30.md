# Submission Execution Status (Round 2)

**Date:** 2026-11-30  
**Decision:** development paused. Focus on submission completion only.  
**Maturity:** research prototype → presentation-ready → deployment foundation prepared → runtime validation incomplete → field validation not authorized.

## P0 — Walkthrough video

**Status:** COMPLETE. Video recorded, narration merged, cut to 2:55 for the 3-minute limit, and uploaded as a public YouTube link: https://youtu.be/OErB8yo5SDI  
**Script:** `pilot/docs/VIDEO_WALKTHROUGH_SCRIPT_2026-11-30.md`  
**Rules:** synthetic/non-identifying content only; show the real app; state when Whisper model or physical microphone is unavailable; no accuracy or impact claims.

The public URL is recorded in `README.md` and the submission packet. Add it to the submission form.

## P1 — Docker verification

**Status:** VERIFIED (2026-11-30). Docker Desktop is not installed on Windows, so Docker Engine was installed inside the existing Ubuntu 24.04 WSL2 distro (root, no Windows admin needed). Verified with Docker Engine `29.1.3` and Docker Compose `v5.8.1` from `/mnt/d/GramVaani`.

**Observed results:**
- `docker compose up --build -d` built both images; backend became `healthy`, frontend `Up`.
- Backend health: `{"status":"ok","pilot":true,"sandbox":false}`.
- Frontend: HTTP 200 on `http://localhost:3010`; browser loaded `/` and `/speak` and rendered providers from the backend capabilities API.
- Synthetic confirm returned `validation.valid=true`, `report.status=confirmed_sample`, `draft_id=draft_f2f76f31212d`.
- Persistence: after `docker compose down && docker compose up -d`, health was OK and `GET /api/drafts/draft_f2f76f31212d` returned the saved draft with `status=confirmed_sample`.
- ASR status: `state=not_loaded`, `local_files_only=True`; capabilities: 4 providers; no `download`/`downloading` lines in backend logs.

**Fixes applied during verification:** pinned `pnpm@9.15.9` via `packageManager`, corrected `pnpm-workspace.yaml`, and changed frontend CMD to `pnpm exec next start -p 3000`.

Reproduction commands (Docker host):

```bash
# 1. Build and start
docker compose up --build -d

# 2. Backend health
curl http://127.0.0.1:8010/api/health
# expect: {"status":"ok","pilot":true,"sandbox":false}

# 3. Frontend
curl -I http://localhost:3010
# expect: HTTP/1.1 200 OK

# 4. Frontend → backend through the browser
# open http://localhost:3010, record/speak or inject synthetic transcript,
# complete review → clarification → report → explicit confirmation → done.

# 5. Persistence after restart
# save a draft in /done, note the draft id, then:
docker compose down
docker compose up -d
curl http://127.0.0.1:8010/api/drafts/<draft_id>
# expect: the saved draft is returned from the pilot-data volume

# 6. Confirm no model download occurred
docker compose logs backend | Select-String -Pattern "download|downloading"
# expect: no model download lines. FASTER_WHISPER_LOCAL_FILES_ONLY=true.

# 7. Cleanup
docker compose down -v
```

If the model is not staged, the faster-whisper provider must report a clear local-cache error and fall back to Browser/Manual — not download a model.

## P2 — Submission audit

| Item | Status |
|---|---|
| Repo clean and pushed | pass — `origin/main` matches local `main`, working tree clean |
| Public-repo hygiene | pass — no screenshots, DBs, logs, `.env`, secrets in tracked changes |
| README local links | pass — 26/26 local links resolve |
| Public deck URL | pass — https://rama-l7.github.io/GramVaani/ returns HTTP 200 |
| Deck vs. code narrative | pass — deck states blocked inference, no field validation, no integration |
| Application limitations doc | `pilot/docs/KNOWN_LIMITATIONS.md` and `pilot/docs/WHISPER_OFFLINE_RUNTIME_BENCHMARK_2026-11-25.md` |
| Video review | pending — operator must review after recording |

Remaining human checks: watch the recorded video for accuracy, confirm the YouTube link is public, and confirm the submission form fields match the README/deck.

## P3 — Full-stack deployment decision

**Decision:** do **not** deploy the live app for this submission unless a judge requirement explicitly demands a public URL.

Rationale: a public backend adds API security, audio handling/storage, secrets, abuse protection, hosting cost and model-resource concerns. The Whisper runtime is not validated with a local model. A public URL is not worth introducing those risks.

**Deployed:** idea deck only (GitHub Pages). **Not deployed:** live frontend/backend.

## Highest-impact gap before submission

The video is the only P0 item still missing. After that, P1 Docker verification is the strongest technical evidence you can add without new features. Provide the judging criteria if you want a line-by-line gap review against them.
