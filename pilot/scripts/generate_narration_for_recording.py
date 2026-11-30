"""Generate narration timed to the actual recorded walkthrough video.

The video file is pilot/docs/narration/export-1796045694862.mp4 (343.1 s).
Segments below were chosen by reviewing the recorded frames. Only public
script text is sent to gTTS. Audio outputs are gitignored.

Usage:
  py -3 pilot/scripts/generate_narration_for_recording.py
"""
from __future__ import annotations

import io
from pathlib import Path

from gtts import gTTS
from pydub import AudioSegment

OUT = Path(__file__).resolve().parents[1] / "docs" / "narration"
VIDEO_MS = 343_100

# (start_ms, text) — aligned to screens observed in the recording.
SEGMENTS = [
    (0, "GramVaani is a Telugu-first, voice-first reporting prototype for Anganwadi work. It is an experimental research tool. It produces local sample reports only — nothing here is official, submitted, or connected to any government system."),
    (25_000, "Our desk research points to total documentation burden — paper registers around 51 to 82 minutes a day and app entry around 13 to 24. The original idea that app entry was the main problem was not supported. We have not observed a real workflow yet, so voice is still a hypothesis."),
    (55_000, "The worker starts with one button and speaks naturally. There are no fields to fill first. Local faster-whisper is the preferred provider when its model is staged; browser speech, cloud HTTP and manual entry remain fallbacks."),
    (90_000, "Recording shows clear start, pause, resume and stop states. When speech is not recognized clearly, the app shows an error, and the worker can retry or use manual entry."),
    (150_000, "The transcript comes back for review. Here the worker can correct speech-recognition mistakes, including numbers, names and dates, before anything is extracted."),
    (195_000, "The extractor never invents values. Missing or ambiguous details become short follow-up questions, answered by voice or text."),
    (220_000, "On the review screen, any field can be corrected without restarting. Activity options are explicit choices, so combined labels can be mapped to valid pilot options or chosen manually."),
    (245_000, "Explicit confirmation is mandatory. Without it, the report stays a draft and is never shown as confirmed."),
    (270_000, "After confirmation, the sample report is completed, saved locally, and can be exported. There is no submission anywhere."),
    (310_000, "Real Whisper inference, physical microphone acceptance and Telugu accuracy are not measured. Voice-first is a hypothesis, not a proven reduction in workload."),
    (330_000, "History shows local sample records with dates and states — completed samples, drafts and corrected drafts. These are synthetic records for demonstration only."),
]


def tts_clip(text: str) -> AudioSegment:
    buf = io.BytesIO()
    gTTS(text=text, lang="en", tld="co.in", slow=False).write_to_fp(buf)
    buf.seek(0)
    return AudioSegment.from_file(buf, format="mp3")


def main() -> None:
    track = AudioSegment.silent(duration=VIDEO_MS)
    for idx, (start, text) in enumerate(SEGMENTS, 1):
        clip = tts_clip(text)
        track = track.overlay(clip, position=start)
        end = start + len(clip)
        print(f"SEGMENT {idx:02d} {start//1000:03d}s-{end/1000:06.1f}s  {text[:60]}")

    out = OUT / "video-matched-gtts.mp3"
    track.export(str(out), format="mp3", bitrate="128k")
    print(f"WROTE {out} ({len(track)/1000:.1f}s, {out.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
