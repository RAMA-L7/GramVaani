"""Build a <=3 minute submission cut from the recorded walkthrough.

Source: pilot/docs/narration/export-1796045694862.mp4 (343.1 s)
Output: pilot/docs/narration/GramVaani_walkthrough_3min.mp4

Only public script text is sent to gTTS. Output files are gitignored.
"""
from __future__ import annotations

import io
import subprocess
from pathlib import Path

from gtts import gTTS
from pydub import AudioSegment

ROOT = Path(__file__).resolve().parents[1] / "docs" / "narration"
SRC = ROOT / "export-1796045694862.mp4"
SILENT = ROOT / "_short_silent.mp4"
AUDIO = ROOT / "_short_narration.mp3"
OUT = ROOT / "GramVaani_walkthrough_3min.mp4"
TOTAL_MS = 175_000

# (source_start_s, source_end_s) — screens actually observed in the recording.
CLIPS = [
    (0, 18),    # Home
    (25, 47),   # research doc
    (85, 120),  # Speak: idle, error, pause, stop, options
    (150, 170), # Review transcript
    (195, 215), # Clarification
    (220, 250), # Report + invalid confirm
    (270, 290), # Done
    (310, 320), # Home / closing
]

# (start_ms, text) placed on the 175 s cut timeline.
NARRATION = [
    (0, "GramVaani is a Telugu-first, voice-first reporting prototype. It produces experimental sample reports only — not official, not submitted."),
    (18_000, "Our desk research points to total documentation burden — paper registers around 51 to 82 minutes a day and app entry around 13 to 24. Voice is still a hypothesis; no real workflow has been observed yet."),
    (40_000, "The worker starts with one button. Local faster-whisper is preferred when its model is staged; browser, cloud and manual entry remain fallbacks."),
    (58_000, "Recording shows clear start, pause, resume and stop states. When speech is not recognized clearly, the app shows an error and the worker can retry or use manual entry."),
    (75_000, "The transcript comes back for review. Here the worker can correct numbers, names and dates before anything is extracted."),
    (95_000, "The extractor never invents values. Missing or ambiguous details become short follow-up questions."),
    (115_000, "On the review screen, any field can be corrected without restarting. Activity options are explicit choices."),
    (130_000, "Explicit confirmation is mandatory. Without it, the report stays a draft and is never shown as confirmed."),
    (150_000, "After confirmation, the sample report is completed, saved locally, and can be exported. There is no submission anywhere."),
    (165_000, "Real Whisper inference and field accuracy are not measured. Voice-first is a hypothesis, not a proven workload reduction."),
]


def run(cmd: list[str]) -> None:
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def cut_video() -> None:
    n = len(CLIPS)
    splits = "".join(f"[s{i}]" for i in range(n))
    parts = [f"[0:v]split={n}{splits}"]
    for i, (start, end) in enumerate(CLIPS):
        parts.append(
            f"[s{i}]trim=start={start}:end={end},setpts=PTS-STARTPTS[v{i}]"
        )
    concat_in = "".join(f"[v{i}]" for i in range(n))
    filt = ";".join(parts) + f";{concat_in}concat=n={n}:v=1:a=0[v]"
    cmd = [
        "ffmpeg", "-hide_banner", "-loglevel", "error", "-i", str(SRC),
        "-filter_complex", filt, "-map", "[v]", "-c:v", "libx264",
        "-preset", "veryfast", "-crf", "23", "-y", str(SILENT),
    ]
    run(cmd)


def make_audio() -> None:
    track = AudioSegment.silent(duration=TOTAL_MS)
    for idx, (start, text) in enumerate(NARRATION, 1):
        buf = io.BytesIO()
        gTTS(text=text, lang="en", tld="co.in", slow=False).write_to_fp(buf)
        buf.seek(0)
        clip = AudioSegment.from_file(buf, format="mp3")
        track = track.overlay(clip, position=start)
        print(f"AUDIO {idx:02d} {start//1000:03d}s-{(start+len(clip))/1000:06.1f}s")
    track.export(str(AUDIO), format="mp3", bitrate="128k")


def mux() -> None:
    run([
        "ffmpeg", "-hide_banner", "-loglevel", "error",
        "-i", str(SILENT), "-i", str(AUDIO),
        "-map", "0:v:0", "-map", "1:a:0", "-c:v", "copy",
        "-c:a", "aac", "-b:a", "192k", "-shortest", "-y", str(OUT),
    ])


def main() -> None:
    cut_video()
    make_audio()
    mux()
    print(f"WROTE {OUT} ({OUT.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
