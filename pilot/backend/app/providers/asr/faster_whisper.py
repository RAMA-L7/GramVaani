"""Local server-side ASR via faster-whisper (optional dependency).

Design goals:
- Reusable model loading (module-level cache; no per-request model init).
- Configurable model/device/compute type with safe auto detection/fallback.
- Runtime status/progress reporting (best-effort).
- Clear errors; no fake recognition.
"""
from __future__ import annotations

import importlib.util
import os
import threading
from pathlib import Path
from typing import Any

from .base import ASRError, ASRProvider, ASRResult

_MODEL_CACHE: dict[tuple[str, str, str, str | None, int, int], Any] = {}
_MODEL_CACHE_LOCK = threading.Lock()
_STATUS_LOCK = threading.Lock()

_STATUS: dict[str, Any] = {
    "state": "not_loaded",  # unavailable|not_loaded|loading|downloading|ready|error
    "message": "faster-whisper model has not been loaded yet.",
    "progress": None,
    "error": None,
    "model": None,
    "device": None,
    "resolved_device": None,
    "compute_type": None,
    "cuda_available": None,
    "supported_compute_types": None,
    "warnings": [],
}


def _installed() -> bool:
    return importlib.util.find_spec("faster_whisper") is not None


def _ctranslate2_spec() -> bool:
    return importlib.util.find_spec("ctranslate2") is not None


def _env_int(name: str, default: int) -> int:
    raw = os.getenv(name)
    if raw is None or raw.strip() == "":
        return default
    try:
        return int(raw)
    except Exception:
        return default


def _env_bool(name: str, default: bool) -> bool:
    raw = os.getenv(name)
    if raw is None:
        return default
    return raw.strip().lower() in {"1", "true", "yes", "on"}


def _normalize_device(device: str | None) -> str:
    d = (device or os.getenv("FASTER_WHISPER_DEVICE") or "cpu").strip().lower()
    return d or "cpu"


def _cuda_available() -> bool | None:
    if not _ctranslate2_spec():
        return None
    try:
        import ctranslate2  # type: ignore

        return int(ctranslate2.get_cuda_device_count()) > 0
    except Exception:
        return None


def _supported_compute_types(device: str) -> list[str] | None:
    if not _ctranslate2_spec():
        return None
    try:
        import ctranslate2  # type: ignore

        types = ctranslate2.get_supported_compute_types(device)
        if isinstance(types, (list, tuple, set)):
            return [str(t) for t in types]
    except Exception:
        return None
    return None


def _resolve_device(requested: str) -> tuple[str, list[str]]:
    warnings: list[str] = []
    req = (requested or "cpu").strip().lower() or "cpu"
    cuda_ok = _cuda_available()
    if req == "auto":
        resolved = "cuda" if cuda_ok else "cpu"
        if resolved == "cpu" and cuda_ok is False:
            warnings.append("FASTER_WHISPER_DEVICE=auto: CUDA not available; falling back to cpu.")
        elif resolved == "cpu" and cuda_ok is None:
            warnings.append("FASTER_WHISPER_DEVICE=auto: CUDA availability unknown; falling back to cpu.")
        return resolved, warnings
    if req == "cuda":
        if cuda_ok:
            return "cuda", warnings
        warnings.append("FASTER_WHISPER_DEVICE=cuda requested but CUDA is unavailable/incompatible; falling back to cpu.")
        return "cpu", warnings
    # cpu or other explicit values: pass through as-is for explicitness, but only cpu/cuda common.
    if req not in {"cpu", "cuda"}:
        warnings.append(f"Unknown FASTER_WHISPER_DEVICE '{requested}'; using as requested.")
    return req, warnings


def _resolve_compute_type(requested: str | None, resolved_device: str) -> tuple[str, list[str]]:
    warnings: list[str] = []
    raw = (requested or os.getenv("FASTER_WHISPER_COMPUTE_TYPE") or "auto").strip().lower()
    if raw in {"", "auto", "default"}:
        supported = _supported_compute_types(resolved_device)
        if resolved_device == "cuda":
            preferred = ["float16", "int8_float16", "int8", "float32"]
        else:
            preferred = ["int8", "int8_float32", "float32", "float16"]
        if supported:
            supported_set = {s.lower() for s in supported}
            for cand in preferred:
                if cand in supported_set:
                    return cand, warnings
            # fallback to first supported
            return str(supported[0]), warnings
        # No supported info; conservative defaults
        return ("float16" if resolved_device == "cuda" else "int8"), warnings
    return raw, warnings


def _set_status(**updates: Any) -> dict[str, Any]:
    with _STATUS_LOCK:
        _STATUS.update(updates)
        return dict(_STATUS)


def get_runtime_status() -> dict[str, Any]:
    installed = _installed()
    requested_device = _normalize_device(os.getenv("FASTER_WHISPER_DEVICE"))
    resolved_device, device_warnings = _resolve_device(requested_device)
    compute_type, compute_warnings = _resolve_compute_type(os.getenv("FASTER_WHISPER_COMPUTE_TYPE"), resolved_device)
    model = (os.getenv("FASTER_WHISPER_MODEL") or "small").strip() or "small"
    with _STATUS_LOCK:
        base = dict(_STATUS)
    # If dependency missing, report unavailable unless a more specific error is present.
    if not installed:
        base.update({
            "state": "unavailable",
            "message": "faster-whisper Python package is not installed in this environment.",
            "error": base.get("error"),
            "progress": base.get("progress"),
        })
    elif base.get("state") == "not_loaded":
        base["message"] = base.get("message") or "faster-whisper is installed; model not loaded yet."

    # Preserve actual loaded model info when available; otherwise report configured/desired values.
    effective_model = base.get("model") or model
    effective_device = base.get("device") or requested_device
    effective_resolved = base.get("resolved_device") or resolved_device
    effective_compute = base.get("compute_type") or compute_type
    if base.get("state") in {"not_loaded", "unavailable", "error"}:
        effective_model = model
        effective_device = requested_device
        effective_resolved = resolved_device
        effective_compute = compute_type

    base.update({
        "installed": installed,
        "available": installed,
        "model": effective_model,
        "device": effective_device,
        "resolved_device": effective_resolved,
        "compute_type": effective_compute,
        "configured_model": model,
        "configured_device": requested_device,
        "configured_resolved_device": resolved_device,
        "configured_compute_type": compute_type,
        "local_files_only": _env_bool("FASTER_WHISPER_LOCAL_FILES_ONLY", True),
        "cuda_available": _cuda_available(),
        "supported_compute_types": _supported_compute_types(effective_resolved),
        "warnings": [*(base.get("warnings") or []), *device_warnings, *compute_warnings],
    })
    # de-duplicate warnings preserving order
    seen = set()
    deduped = []
    for w in base["warnings"]:
        if w and w not in seen:
            seen.add(w)
            deduped.append(w)
    base["warnings"] = deduped
    return base


# Backward/explicit alias requested by task.
def get_model_status() -> dict[str, Any]:
    return get_runtime_status()


def _cache_key(model_name: str, device: str, compute_type: str, download_root: str | None, cpu_threads: int, num_workers: int) -> tuple[str, str, str, str | None, int, int]:
    return (model_name, device, compute_type, download_root, cpu_threads, num_workers)


def _load_model(model_name: str, device: str, compute_type: str, download_root: str | None, local_files_only: bool, cpu_threads: int, num_workers: int) -> Any:
    key = _cache_key(model_name, device, compute_type, download_root, cpu_threads, num_workers)
    with _MODEL_CACHE_LOCK:
        cached = _MODEL_CACHE.get(key)
    if cached is not None:
        _set_status(state="ready", message="Model loaded from cache.", progress=1.0, error=None,
                    model=model_name, device=device, resolved_device=device, compute_type=compute_type)
        return cached

    _set_status(
        state="loading",
        message=(
            f"Loading local faster-whisper model '{model_name}' from cache/local files..."
            if local_files_only
            else f"Loading/downloading faster-whisper model '{model_name}' (best-effort status; may download on first use)."
        ),
        progress=None, error=None, model=model_name, device=device, resolved_device=device, compute_type=compute_type,
    )
    try:
        from faster_whisper import WhisperModel  # type: ignore
    except Exception as exc:
        _set_status(state="error", message="Failed to import faster-whisper.", progress=None, error=str(exc))
        raise

    kwargs: dict[str, Any] = {
        "device": device,
        "compute_type": compute_type,
        "local_files_only": bool(local_files_only),
    }
    if download_root:
        kwargs["download_root"] = download_root
    if cpu_threads > 0:
        kwargs["cpu_threads"] = cpu_threads
    if num_workers > 0:
        kwargs["num_workers"] = num_workers

    _set_status(state="loading", message=f"Initializing faster-whisper model '{model_name}' on {device} ({compute_type})...",
                progress=None, error=None)
    model = WhisperModel(model_name, **kwargs)
    with _MODEL_CACHE_LOCK:
        _MODEL_CACHE[key] = model
    _set_status(state="ready", message=f"Model '{model_name}' ready on {device} ({compute_type}).", progress=1.0, error=None,
                model=model_name, device=device, resolved_device=device, compute_type=compute_type)
    return model


def clear_model_cache() -> None:
    with _MODEL_CACHE_LOCK:
        _MODEL_CACHE.clear()
    _set_status(state="not_loaded", message="Model cache cleared.", progress=None, error=None)


class FasterWhisperASRProvider(ASRProvider):
    id = "faster_whisper"
    label = "Local faster-whisper (server-side)"
    mode = "server"

    def _model_name(self) -> str:
        return (os.getenv("FASTER_WHISPER_MODEL") or "small").strip() or "small"

    def _settings(self) -> dict[str, Any]:
        requested_device = _normalize_device(os.getenv("FASTER_WHISPER_DEVICE"))
        resolved_device, device_warnings = _resolve_device(requested_device)
        compute_type, compute_warnings = _resolve_compute_type(os.getenv("FASTER_WHISPER_COMPUTE_TYPE"), resolved_device)
        download_root = (os.getenv("FASTER_WHISPER_DOWNLOAD_ROOT") or "").strip() or None
        local_files_only = _env_bool("FASTER_WHISPER_LOCAL_FILES_ONLY", True)
        return {
            "model": self._model_name(),
            "device": requested_device,
            "resolved_device": resolved_device,
            "compute_type": compute_type,
            "download_root": download_root,
            "local_files_only": local_files_only,
            "cpu_threads": _env_int("FASTER_WHISPER_CPU_THREADS", 0),
            "num_workers": _env_int("FASTER_WHISPER_NUM_WORKERS", 1),
            "beam_size": _env_int("FASTER_WHISPER_BEAM_SIZE", 5),
            "language": (os.getenv("FASTER_WHISPER_LANGUAGE") or "te").strip() or "te",
            "vad_filter": _env_bool("FASTER_WHISPER_VAD_FILTER", True),
            "warnings": [*device_warnings, *compute_warnings],
        }

    def capability(self) -> dict[str, Any]:
        installed = _installed()
        cfg = self._settings()
        status = get_runtime_status()
        notes = [
            "Runs locally on the server when faster-whisper and model files are available.",
            (
                "Local-files-only mode is enabled: model download/network fallback is disabled; a pre-staged local model/cache is required."
                if cfg.get("local_files_only", True)
                else "Local-files-only mode is disabled; model download/network access may occur on first use depending on cache/configuration."
            ),
            "Accent/noise robustness for Telugu is not guaranteed (no provider chosen from advertised accuracy).",
        ]
        if not installed:
            notes.append("faster-whisper Python package is not installed in this environment.")
        notes.extend(cfg.get("warnings") or [])
        # preserve order, dedupe
        deduped_notes: list[str] = []
        seen = set()
        for n in notes:
            if n and n not in seen:
                seen.add(n)
                deduped_notes.append(n)
        runtime = {
            **status,
            "state": status.get("state"),
            "progress": status.get("progress"),
            "message": status.get("message"),
            "error": status.get("error"),
            "model": cfg["model"],
            "device": cfg["device"],
            "resolved_device": cfg["resolved_device"],
            "compute_type": cfg["compute_type"],
            "local_files_only": cfg.get("local_files_only", True),
            "download_root": cfg.get("download_root"),
            "cuda_available": status.get("cuda_available"),
            "supported_compute_types": status.get("supported_compute_types"),
        }
        return {
            "id": self.id,
            "label": self.label,
            "available": installed,
            "mode": self.mode,
            "requires": ["pip/uv optional dependency: faster-whisper", f"Model availability/download for '{cfg['model']}'", "Sufficient CPU/GPU resources"],
            "notes": deduped_notes,
            "configured": installed,
            "model": cfg["model"],
            "status": runtime.get("state"),
            "state": runtime.get("state"),
            "progress": runtime.get("progress"),
            "message": runtime.get("message"),
            "device": cfg["device"],
            "resolved_device": cfg["resolved_device"],
            "compute_type": cfg["compute_type"],
            "runtime": runtime,
        }

    async def transcribe_audio(self, audio_path: Path, language: str | None = None, content_type: str | None = None, filename: str | None = None) -> ASRResult:
        if not _installed():
            _set_status(state="unavailable", message="faster-whisper Python package is not installed in this environment.", error="missing_dependency", progress=None)
            raise ASRError(
                "faster-whisper is not installed. Install optional dependencies and ensure model access, or choose another provider.",
                status_code=503,
                details={"provider": self.id, "missing_dependency": "faster-whisper"},
            )

        cfg = self._settings()
        warnings: list[str] = [
            "Local faster-whisper transcription attempted; Telugu accent/noise robustness is not guaranteed.",
            *[w for w in (cfg.get("warnings") or []) if w],
        ]
        # de-dupe warnings
        seen = set()
        deduped_warnings = []
        for w in warnings:
            if w not in seen:
                seen.add(w)
                deduped_warnings.append(w)
        warnings = deduped_warnings

        requested_lang = (language or cfg["language"] or "te").split("-")[0] or "te"
        model_name = cfg["model"]
        resolved_device = cfg["resolved_device"]
        compute_type = cfg["compute_type"]

        try:
            model = _load_model(
                model_name=model_name,
                device=resolved_device,
                compute_type=compute_type,
                download_root=cfg["download_root"],
                local_files_only=bool(cfg.get("local_files_only", True)),
                cpu_threads=int(cfg["cpu_threads"]),
                num_workers=int(cfg["num_workers"]),
            )
        except Exception as exc:
            # Try graceful fallback for common device/compute incompatibility when auto/default resolution wasn't enough.
            err_msg = str(exc)
            fallback_attempted = False
            if resolved_device == "cuda":
                fallback_attempted = True
                warnings.append(f"CUDA faster-whisper init failed; falling back to cpu. Error: {err_msg}")
                _set_status(state="loading", message="CUDA init failed; retrying on cpu...", progress=None, error=err_msg)
                try:
                    cpu_compute, cpu_warnings = _resolve_compute_type("auto", "cpu")
                    warnings.extend([w for w in cpu_warnings if w not in warnings])
                    model = _load_model(
                        model_name=model_name,
                        device="cpu",
                        compute_type=cpu_compute,
                        download_root=cfg["download_root"],
                        local_files_only=bool(cfg.get("local_files_only", True)),
                        cpu_threads=int(cfg["cpu_threads"]),
                        num_workers=int(cfg["num_workers"]),
                    )
                    resolved_device = "cpu"
                    compute_type = cpu_compute
                except Exception as cpu_exc:
                    _set_status(state="error", message="faster-whisper model initialization failed on CUDA and cpu fallback.", error=str(cpu_exc), progress=None)
                    raise ASRError(
                        f"faster-whisper model initialization failed: {cpu_exc}",
                        status_code=503,
                        details={"provider": self.id, "model": model_name, "device": cfg["device"], "resolved_device": "cpu", "compute_type": compute_type},
                    ) from cpu_exc
            else:
                _set_status(state="error", message="faster-whisper model initialization/download failed.", error=err_msg, progress=None)
                raise ASRError(
                    f"faster-whisper model initialization/download failed: {err_msg}",
                    status_code=503,
                    details={"provider": self.id, "model": model_name, "device": cfg["device"], "resolved_device": resolved_device, "compute_type": compute_type, "fallback_attempted": fallback_attempted},
                ) from exc

        try:
            segments_iter, info = model.transcribe(
                str(audio_path),
                language=requested_lang,
                beam_size=max(1, int(cfg["beam_size"])),
                vad_filter=bool(cfg["vad_filter"]),
            )
        except Exception as exc:
            msg = str(exc)
            # Audio decode/format errors: return clear 422; other failures 503.
            lower = msg.lower()
            decode_markers = ["avformat", "decoder", "decode", "invalid data", "ebml", "format", "moov", "pcm", "wav", "audio"]
            status_code = 422 if any(m in lower for m in decode_markers) else 503
            if status_code == 503:
                _set_status(state="error", message="faster-whisper transcription failed.", error=msg)
            raise ASRError(
                f"faster-whisper transcription failed: {msg}",
                status_code=status_code,
                details={"provider": self.id, "model": model_name, "device": cfg["device"], "resolved_device": resolved_device, "compute_type": compute_type},
            ) from exc

        try:
            segments = []
            texts = []
            for seg in segments_iter:
                seg_text = (getattr(seg, "text", "") or "").strip()
                if seg_text:
                    texts.append(seg_text)
                segments.append({
                    "start": getattr(seg, "start", None),
                    "end": getattr(seg, "end", None),
                    "text": seg_text,
                    "avg_logprob": getattr(seg, "avg_logprob", None),
                    "no_speech_prob": getattr(seg, "no_speech_prob", None),
                })
            transcript = " ".join(texts).strip()
        except Exception as exc:
            _set_status(state="error", message="Failed while reading faster-whisper segments.", error=str(exc))
            raise ASRError(
                f"faster-whisper transcription failed while reading segments: {exc}",
                status_code=503,
                details={"provider": self.id, "model": model_name},
            ) from exc

        if not transcript:
            raise ASRError(
                "faster-whisper produced no transcript. Audio may be silent/unclear or model/language settings may need adjustment.",
                status_code=422,
                details={"provider": self.id, "model": model_name, "language": requested_lang},
            )

        duration_ms = None
        if getattr(info, "duration", None) is not None:
            try:
                duration_ms = int(float(info.duration) * 1000)
            except Exception:
                duration_ms = None
        detected_lang = getattr(info, "language", None) or requested_lang
        confidence = None
        if getattr(info, "language_probability", None) is not None:
            try:
                confidence = float(info.language_probability)
            except Exception:
                confidence = None

        _set_status(state="ready", message=f"Model '{model_name}' ready.", progress=1.0, error=None,
                    model=model_name, device=cfg["device"], resolved_device=resolved_device, compute_type=compute_type)
        return ASRResult(
            transcript=transcript,
            original_transcript=transcript,
            provider=self.id,
            language=detected_lang,
            duration_ms=duration_ms,
            segments=segments,
            confidence=confidence,
            warnings=warnings,
            simulated=False,
            meta={
                "model": model_name,
                "device": cfg["device"],
                "resolved_device": resolved_device,
                "compute_type": compute_type,
                "beam_size": max(1, int(cfg["beam_size"])),
                "vad_filter": bool(cfg["vad_filter"]),
                "cuda_available": _cuda_available(),
            },
        )
