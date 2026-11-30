from __future__ import annotations

import sys
import types

import asyncio

import pytest

import app.providers.asr.faster_whisper as fw
from app.providers.asr.base import ASRError


class FakeSeg:
    def __init__(self, text, start=0.0, end=1.0, avg_logprob=-0.1, no_speech_prob=0.01):
        self.text = text
        self.start = start
        self.end = end
        self.avg_logprob = avg_logprob
        self.no_speech_prob = no_speech_prob


class FakeInfo:
    def __init__(self, language="te", language_probability=0.99, duration=1.23):
        self.language = language
        self.language_probability = language_probability
        self.duration = duration


class FakeWhisperModel:
    calls = []

    def __init__(self, model_name, **kwargs):
        self.model_name = model_name
        self.kwargs = kwargs
        FakeWhisperModel.calls.append({"model_name": model_name, **kwargs})

    def transcribe(self, audio_path, **kwargs):
        self.last_transcribe = {"audio_path": audio_path, **kwargs}
        return [FakeSeg(" నమస్కారం", 0.0, 0.8), FakeSeg("పరీక్ష", 0.8, 1.2)], FakeInfo(language="te", language_probability=0.95, duration=1.2)


@pytest.fixture(autouse=True)
def reset_fw_state(monkeypatch):
    fw.clear_model_cache()
    fw._set_status(state="not_loaded", message="faster-whisper model has not been loaded yet.", progress=None, error=None,
                   model=None, device=None, resolved_device=None, compute_type=None, cuda_available=None,
                   supported_compute_types=None, warnings=[])
    FakeWhisperModel.calls = []
    for k in [
        "FASTER_WHISPER_MODEL", "FASTER_WHISPER_DEVICE", "FASTER_WHISPER_COMPUTE_TYPE",
        "FASTER_WHISPER_DOWNLOAD_ROOT", "FASTER_WHISPER_LOCAL_FILES_ONLY", "FASTER_WHISPER_LANGUAGE", "FASTER_WHISPER_CPU_THREADS",
        "FASTER_WHISPER_NUM_WORKERS", "FASTER_WHISPER_BEAM_SIZE", "FASTER_WHISPER_VAD_FILTER",
        "FASTER_WHISPER_WARMUP_ON_STARTUP",
    ]:
        monkeypatch.delenv(k, raising=False)
    yield
    fw.clear_model_cache()


def _install_fake_modules(monkeypatch, cuda_count=0, supported=None):
    fake_fw_mod = types.ModuleType("faster_whisper")
    fake_fw_mod.WhisperModel = FakeWhisperModel
    monkeypatch.setitem(sys.modules, "faster_whisper", fake_fw_mod)

    fake_ct2 = types.ModuleType("ctranslate2")
    fake_ct2.get_cuda_device_count = lambda: cuda_count
    fake_ct2.get_supported_compute_types = lambda device="cpu": list(supported) if supported is not None else (["float16", "int8_float16", "int8", "float32"] if device == "cuda" else ["int8", "float32", "int8_float32"])
    monkeypatch.setitem(sys.modules, "ctranslate2", fake_ct2)

    real_find_spec = __import__("importlib").util.find_spec

    def fake_find_spec(name, package=None):
        if name in {"faster_whisper", "ctranslate2"}:
            return object()
        return real_find_spec(name, package)

    monkeypatch.setattr(fw.importlib.util, "find_spec", fake_find_spec)
    return fake_fw_mod, fake_ct2


def test_capability_reports_installed(monkeypatch):
    _install_fake_modules(monkeypatch)
    monkeypatch.setenv("FASTER_WHISPER_MODEL", "small")
    cap = fw.FasterWhisperASRProvider().capability()
    assert cap["id"] == "faster_whisper"
    assert cap["available"] is True
    assert cap["configured"] is True
    assert cap["model"] == "small"
    assert cap["status"] in {"not_loaded", "ready", "loading", "downloading", "error", "unavailable"}
    assert "runtime" in cap
    assert cap["runtime"]["state"] == cap["status"]


def test_capability_reports_uninstalled(monkeypatch):
    real_find_spec = __import__("importlib").util.find_spec

    def fake_find_spec(name, package=None):
        if name == "faster_whisper":
            return None
        return real_find_spec(name, package)

    monkeypatch.setattr(fw.importlib.util, "find_spec", fake_find_spec)
    cap = fw.FasterWhisperASRProvider().capability()
    assert cap["available"] is False
    assert cap["configured"] is False
    assert cap["status"] == "unavailable"
    assert any("not installed" in n.lower() for n in cap["notes"])


def test_model_cache_reuse_same_config(monkeypatch, tmp_path):
    _install_fake_modules(monkeypatch)
    monkeypatch.setenv("FASTER_WHISPER_MODEL", "small")
    monkeypatch.setenv("FASTER_WHISPER_DEVICE", "cpu")
    monkeypatch.setenv("FASTER_WHISPER_COMPUTE_TYPE", "int8")
    audio = tmp_path / "a.wav"
    audio.write_bytes(b"RIFFfake")

    provider = fw.FasterWhisperASRProvider()
    r1 = asyncio.run(provider.transcribe_audio(audio, language='te-IN'))
    r2 = asyncio.run(provider.transcribe_audio(audio, language='te-IN'))
    assert r1.transcript
    assert r2.transcript
    assert len(FakeWhisperModel.calls) == 1
    assert FakeWhisperModel.calls[0].get("local_files_only") is True


def test_device_auto_fallback_to_cpu(monkeypatch, tmp_path):
    _install_fake_modules(monkeypatch, cuda_count=0, supported=["int8", "float32"])
    monkeypatch.setenv("FASTER_WHISPER_DEVICE", "auto")
    monkeypatch.setenv("FASTER_WHISPER_COMPUTE_TYPE", "auto")
    audio = tmp_path / "a.wav"
    audio.write_bytes(b"RIFFfake")

    provider = fw.FasterWhisperASRProvider()
    result = asyncio.run(provider.transcribe_audio(audio, language='te-IN'))
    assert result.meta["device"] == "auto"
    assert result.meta["resolved_device"] == "cpu"
    assert result.meta["compute_type"] in {"int8", "float32", "int8_float32"}
    assert any("fallback" in w.lower() or "cuda" in w.lower() for w in result.warnings)


def test_compute_type_fallback(monkeypatch, tmp_path):
    _install_fake_modules(monkeypatch, cuda_count=0, supported=["float32"])
    monkeypatch.setenv("FASTER_WHISPER_DEVICE", "cpu")
    monkeypatch.setenv("FASTER_WHISPER_COMPUTE_TYPE", "auto")
    audio = tmp_path / "a.wav"
    audio.write_bytes(b"RIFFfake")

    provider = fw.FasterWhisperASRProvider()
    result = asyncio.run(provider.transcribe_audio(audio, language='te-IN'))
    assert result.meta["compute_type"] == "float32"


def test_transcribe_success_maps_fields(monkeypatch, tmp_path):
    _install_fake_modules(monkeypatch)
    monkeypatch.setenv("FASTER_WHISPER_MODEL", "small")
    monkeypatch.setenv("FASTER_WHISPER_LANGUAGE", "te")
    audio = tmp_path / "a.wav"
    audio.write_bytes(b"RIFFfake")

    provider = fw.FasterWhisperASRProvider()
    result = asyncio.run(provider.transcribe_audio(audio, language='te-IN', content_type='audio/wav', filename='a.wav'))
    assert result.provider == "faster_whisper"
    assert result.simulated is False
    assert result.language == "te"
    assert result.transcript == "నమస్కారం పరీక్ష"
    assert result.original_transcript == result.transcript
    assert result.duration_ms == 1200
    assert result.confidence == 0.95
    assert isinstance(result.segments, list) and len(result.segments) == 2
    assert result.segments[0]["text"] == "నమస్కారం"
    assert "model" in result.meta and result.meta["model"] == "small"
    assert result.meta["resolved_device"]
    assert result.meta["compute_type"]


def test_empty_transcript_error(monkeypatch, tmp_path):
    _install_fake_modules(monkeypatch)

    class EmptyModel(FakeWhisperModel):
        def transcribe(self, audio_path, **kwargs):
            return [], FakeInfo(language="te", language_probability=0.1, duration=0.5)

    sys.modules["faster_whisper"].WhisperModel = EmptyModel
    audio = tmp_path / "a.wav"
    audio.write_bytes(b"RIFFfake")
    provider = fw.FasterWhisperASRProvider()
    with pytest.raises(ASRError) as ei:
        asyncio.run(provider.transcribe_audio(audio, language='te'))
    assert ei.value.status_code == 422
    assert "no transcript" in ei.value.message.lower()


def test_missing_dependency_error(monkeypatch, tmp_path):
    real_find_spec = __import__("importlib").util.find_spec

    def fake_find_spec(name, package=None):
        if name == "faster_whisper":
            return None
        return real_find_spec(name, package)

    monkeypatch.setattr(fw.importlib.util, "find_spec", fake_find_spec)
    audio = tmp_path / "a.wav"
    audio.write_bytes(b"RIFFfake")
    provider = fw.FasterWhisperASRProvider()
    with pytest.raises(ASRError) as ei:
        asyncio.run(provider.transcribe_audio(audio, language='te'))
    assert ei.value.status_code == 503
    assert ei.value.details.get("missing_dependency") == "faster-whisper"


def test_runtime_status_endpoint(client, monkeypatch):
    # status endpoint should work regardless of faster-whisper installation
    real_find_spec = __import__("importlib").util.find_spec

    def fake_find_spec(name, package=None):
        if name == "faster_whisper":
            return None
        return real_find_spec(name, package)

    monkeypatch.setattr(fw.importlib.util, "find_spec", fake_find_spec)
    r = client.get("/api/asr/status")
    assert r.status_code == 200
    body = r.json()
    assert "providers" in body
    by_provider = {p.get("provider"): p for p in body["providers"]}
    assert "faster_whisper" in by_provider
    assert by_provider["faster_whisper"]["state"] in {"unavailable", "not_loaded", "error"}

    r2 = client.get("/api/asr/status", params={"provider": "faster_whisper"})
    assert r2.status_code == 200
    b2 = r2.json()
    assert b2["provider"] == "faster_whisper"
    assert "state" in b2


def test_provider_switching_regression(client):
    # browser/manual/cloud_http behavior should be unchanged
    files = {"audio": ("test.wav", b"RIFF....WAVEfmt ", "audio/wav")}
    r_manual = client.post("/api/asr/transcribe", data={"provider": "manual"}, files=files)
    assert r_manual.status_code == 400
    assert "manual" in str(r_manual.json()).lower()

    files = {"audio": ("test.wav", b"RIFF....WAVEfmt ", "audio/wav")}
    r_browser = client.post("/api/asr/transcribe", data={"provider": "browser"}, files=files)
    assert r_browser.status_code == 400
    assert "submit-text" in str(r_browser.json()) or "browser" in str(r_browser.json()).lower()

    files = {"audio": ("test.wav", b"RIFF....WAVEfmt ", "audio/wav")}
    r_cloud = client.post("/api/asr/transcribe", data={"provider": "cloud_http"}, files=files)
    assert r_cloud.status_code == 503
    detail = r_cloud.json().get("detail", {})
    assert "CLOUD_ASR_PROVIDER" in str(detail) or "configured" in str(detail).lower()
