"""FastAPI application for the GramVaani pilot backend.

Experimental pilot: real audio/transcript workflow, provider-independent ASR
adapters, and sample-report generation only. PILOT_UNVERIFIED / NOT_OFFICIAL /
NOT SUBMITTED to any government system.
"""
from __future__ import annotations

import os
import threading
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .api.routes import router as api_router
from .config import ensure_audio_tmp, get_settings
from .db import init_db


def _warmup_faster_whisper_if_enabled() -> None:
    enabled = (os.getenv("FASTER_WHISPER_WARMUP_ON_STARTUP") or "false").strip().lower() in {"1", "true", "yes", "on"}
    if not enabled:
        return

    def _run() -> None:
        try:
            from .providers.asr.faster_whisper import FasterWhisperASRProvider

            provider = FasterWhisperASRProvider()
            cap = provider.capability()
            if not cap.get("available"):
                return
            # Best-effort warmup: trigger model load by accessing internal loader through a tiny transcribe is unsafe.
            # Instead, load via provider settings/cache path.
            from .providers.asr.faster_whisper import _load_model, _resolve_compute_type, _resolve_device, _normalize_device
            model = (os.getenv("FASTER_WHISPER_MODEL") or "small").strip() or "small"
            requested_device = _normalize_device(os.getenv("FASTER_WHISPER_DEVICE"))
            resolved_device, _ = _resolve_device(requested_device)
            compute_type, _ = _resolve_compute_type(os.getenv("FASTER_WHISPER_COMPUTE_TYPE"), resolved_device)
            download_root = (os.getenv("FASTER_WHISPER_DOWNLOAD_ROOT") or "").strip() or None
            cpu_threads = int((os.getenv("FASTER_WHISPER_CPU_THREADS") or "0").strip() or 0)
            num_workers = int((os.getenv("FASTER_WHISPER_NUM_WORKERS") or "1").strip() or 1)
            local_files_only = (os.getenv("FASTER_WHISPER_LOCAL_FILES_ONLY") or "true").strip().lower() in {"1", "true", "yes", "on"}
            _load_model(model, resolved_device, compute_type, download_root, local_files_only, cpu_threads, num_workers)
        except Exception:
            # Warmup must never crash startup; status/errors are exposed via runtime status.
            return

    thread = threading.Thread(target=_run, name="faster-whisper-warmup", daemon=True)
    thread.start()


@asynccontextmanager
async def lifespan(app: FastAPI):
    ensure_audio_tmp()
    init_db()
    _warmup_faster_whisper_if_enabled()
    yield


settings = get_settings()
app = FastAPI(
    title="GramVaani Pilot Backend",
    description=(
        "Pilot backend with real audio upload/transcription workflow, provider-independent ASR adapters, "
        "grounded extraction, clarification, confirmation, draft/export APIs, and experimental sample reports. "
        "PILOT_UNVERIFIED / NOT_OFFICIAL / NOT SUBMITTED to any government system."
    ),
    version="0.1.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.get("cors_origins", ["http://localhost:3000", "http://localhost:3010"]),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_router)
