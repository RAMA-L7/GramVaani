"""Synthetic ASR pipeline benchmark for GramVaani pilot.

Safety:
- Synthetic/non-identifying audio only (generated locally).
- No external data transmission by this script.
- No audio retained: temporary files are deleted.
- Does NOT claim ASR accuracy. Real Telugu/code-mixing accuracy requires consented corpus.

Usage (from repo root or pilot/scripts):
  py -3 pilot/scripts/benchmark_whisper_pipeline.py --out pilot/evaluation/results/whisper-pipeline-smoke.local.json

To attempt local faster-whisper inference (only if model is already available locally):
  py -3 pilot/scripts/benchmark_whisper_pipeline.py --run-whisper --local-files-only --model small --device cpu --compute-type int8
"""
from __future__ import annotations

import argparse
import gc
import importlib.util
import json
import math
import os
import platform
import struct
import tempfile
import time
import wave
from pathlib import Path


def write_synthetic_wav(path: Path, seconds: float = 2.0, sr: int = 16000, freq: float = 220.0) -> dict:
    """Generate a tiny synthetic WAV (tone + silence). Not speech; pipeline smoke only."""
    n = int(seconds * sr)
    amp = 12000
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        for i in range(n):
            # simple tone with silence gaps; not representative of speech
            if i % 8000 < 6000:
                sample = int(amp * math.sin(2 * math.pi * freq * (i / sr)))
            else:
                sample = 0
            wf.writeframes(struct.pack("<h", sample))
    return {"path": str(path), "seconds": seconds, "sample_rate": sr, "freq_hz": freq, "bytes": path.stat().st_size}


def try_import(module: str) -> bool:
    return importlib.util.find_spec(module) is not None


def get_rss_mb() -> float | None:
    try:
        import psutil  # type: ignore

        return psutil.Process(os.getpid()).memory_info().rss / (1024 * 1024)
    except Exception:
        # Windows fallback: psutil may not be installed; avoid hard dep.
        return None


def benchmark_faster_whisper(args, wav_info: dict) -> dict:
    result = {
        "ran": False,
        "reason": None,
        "model": args.model,
        "device": args.device,
        "compute_type": args.compute_type,
        "language": args.language,
        "local_files_only": args.local_files_only,
    }
    if not args.run_whisper:
        result["reason"] = "skipped (--run-whisper not set)"
        return result
    if not try_import("faster_whisper"):
        result["reason"] = "faster_whisper not installed"
        return result

    try:
        from faster_whisper import WhisperModel  # type: ignore
    except Exception as exc:
        result["reason"] = f"import failed: {exc}"
        return result

    try:
        import ctranslate2  # type: ignore

        result["cuda_device_count"] = int(ctranslate2.get_cuda_device_count())
        result["cpu_compute_types"] = list(ctranslate2.get_supported_compute_types("cpu"))
        if result["cuda_device_count"] > 0:
            result["cuda_compute_types"] = list(ctranslate2.get_supported_compute_types("cuda"))
    except Exception as exc:
        result["ctranslate2_probe_error"] = str(exc)

    # Safety: avoid accidental model download unless explicitly allowed.
    if not args.local_files_only and not args.allow_download:
        result["reason"] = "refused: model download may use network; pass --local-files-only or --allow-download explicitly"
        return result

    t0 = time.perf_counter()
    rss_before = get_rss_mb()
    try:
        model = WhisperModel(
            args.model,
            device=args.device,
            compute_type=args.compute_type,
            download_root=args.download_root or None,
            local_files_only=args.local_files_only,
        )
    except Exception as exc:
        result["reason"] = f"model load failed: {exc}"
        result["load_seconds"] = round(time.perf_counter() - t0, 4)
        return result
    load_s = time.perf_counter() - t0
    rss_after_load = get_rss_mb()

    # Warmup/inference on synthetic tone WAV (not speech). Expect empty/garbled output; DO NOT treat as quality.
    t1 = time.perf_counter()
    try:
        segments, info = model.transcribe(wav_info["path"], language=args.language, beam_size=args.beam_size, vad_filter=args.vad_filter)
        segments = list(segments)
        transcribe_s = time.perf_counter() - t1
        text = "".join(getattr(s, "text", "") or "" for s in segments).strip()
        result.update({
            "ran": True,
            "load_seconds": round(load_s, 4),
            "transcribe_seconds": round(transcribe_s, 4),
            "rtf": round(transcribe_s / wav_info["seconds"], 4) if wav_info["seconds"] else None,
            "segments_count": len(segments),
            "transcript_nonempty": bool(text),
            "transcript_char_count": len(text),
            "detected_language": getattr(info, "language", None),
            "language_probability": getattr(info, "language_probability", None),
            "duration": getattr(info, "duration", None),
            "rss_mb_before": rss_before,
            "rss_mb_after_load": rss_after_load,
            "rss_mb_after_transcribe": get_rss_mb(),
            "quality_note": "Synthetic tone WAV is not speech; transcript quality/accuracy is not evaluated.",
        })
    except Exception as exc:
        result.update({
            "ran": False,
            "reason": f"transcribe failed: {exc}",
            "load_seconds": round(load_s, 4),
        })
    finally:
        del model
        gc.collect()
    return result


def main() -> int:
    ap = argparse.ArgumentParser(description="Synthetic faster-whisper pipeline benchmark (no accuracy claims)")
    ap.add_argument("--out", default="", help="Write JSON report to path")
    ap.add_argument("--seconds", type=float, default=2.0)
    ap.add_argument("--run-whisper", action="store_true", help="Attempt local faster-whisper model load+transcription")
    ap.add_argument("--allow-download", action="store_true", help="Allow model download (uses network). Off by default.")
    ap.add_argument("--local-files-only", action="store_true", help="Do not download; require local model files/cache")
    ap.add_argument("--model", default=os.getenv("FASTER_WHISPER_MODEL", "small"))
    ap.add_argument("--device", default=os.getenv("FASTER_WHISPER_DEVICE", "auto"))
    ap.add_argument("--compute-type", default=os.getenv("FASTER_WHISPER_COMPUTE_TYPE", "int8"))
    ap.add_argument("--download-root", default=os.getenv("FASTER_WHISPER_DOWNLOAD_ROOT", ""))
    ap.add_argument("--language", default="te")
    ap.add_argument("--beam-size", type=int, default=5)
    ap.add_argument("--vad-filter", action="store_true", default=True)
    ap.add_argument("--no-vad-filter", action="store_false", dest="vad_filter")
    args = ap.parse_args()

    report = {
        "benchmark": "gramvaani_pilot_whisper_pipeline_smoke",
        "timestamp": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "synthetic": True,
        "real_speech": False,
        "accuracy_claimed": False,
        "environment": {
            "platform": platform.platform(),
            "python": platform.python_version(),
            "machine": platform.machine(),
            "processor": platform.processor(),
            "cpu_count": os.cpu_count(),
        },
        "dependencies": {
            "faster_whisper_installed": try_import("faster_whisper"),
            "ctranslate2_installed": try_import("ctranslate2"),
            "ffmpeg_on_path": bool(os.system("ffmpeg -version >NUL 2>&1") == 0) if os.name == "nt" else bool(os.system("ffmpeg -version >/dev/null 2>&1") == 0),
        },
        "notes": [
            "Synthetic tone WAV only; not speech. No WER/CER/number accuracy measured.",
            "No audio retained; temp files deleted.",
            "No external data transmission by this script unless --allow-download is explicitly set.",
            "Real Telugu/code-mixed/number accuracy and correction effort require consented evaluation corpus (D-12).",
        ],
    }

    with tempfile.TemporaryDirectory(prefix="gv-asr-bench-") as td:
        wav_path = Path(td) / "synthetic.wav"
        wav_info = write_synthetic_wav(wav_path, seconds=args.seconds)
        report["synthetic_audio"] = {k: v for k, v in wav_info.items() if k != "path"}
        report["faster_whisper"] = benchmark_faster_whisper(args, wav_info)
        # temp dir cleanup deletes WAV
    report["audio_retained"] = False

    text = json.dumps(report, indent=2, ensure_ascii=False)
    print(text)
    if args.out:
        out = Path(args.out)
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(text, encoding="utf-8")
        print(f"\nWrote {out}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
