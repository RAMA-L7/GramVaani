"""Generate more natural English narration with gTTS (online TTS service).

Only the public script text is sent to the TTS service. No personal,
participant or audio data is used. Output MP3 files are gitignored.

Usage:
  py -3 pilot/scripts/generate_narration_gtts.py
"""
from __future__ import annotations

from pathlib import Path

from gtts import gTTS

OUT = Path(__file__).resolve().parents[1] / "docs" / "narration"
OUT.mkdir(parents=True, exist_ok=True)

CORE = [
    "GramVaani is a Telugu-first, voice-first reporting prototype for Anganwadi work. It is an experimental research tool. It produces local sample reports only — nothing here is official, submitted, or connected to any government system.",
    "Our desk research points to total documentation burden — paper registers around 51 to 82 minutes a day and app entry around 13 to 24. The original idea that app entry was the main problem was not supported. We have not observed a real workflow yet, so voice is still a hypothesis.",
    "The worker starts with one button and speaks naturally. There are no fields to fill first. Local faster-whisper is the preferred provider when its model is staged; browser speech, cloud HTTP and manual entry remain fallbacks. Runtime status is visible, and model downloads are blocked.",
    "Recording gives clear start, processing and stop states. The transcript comes back for review — and this is the critical design point: the transcript, not the raw audio, becomes the editable source of truth.",
    "The worker can correct speech-recognition mistakes, including numbers, names and dates. Only then do we extract fields. The extractor never invents values: missing or ambiguous items become short follow-up questions.",
    "Questions are focused on what is missing or unclear. On the review screen, any field can be corrected by typing or by voice, without restarting. Activity options are explicit choices, so free-form or combined labels are mapped to valid pilot options or left for the worker to choose.",
    "Explicit confirmation is mandatory. Without it, the report stays a draft and is never shown as confirmed. With it, the sample report is completed, saved locally, and can be exported. There is no submission anywhere.",
    "Automated tests and the local build pass. Real Whisper inference, physical microphone acceptance, Telugu accuracy and field impact are not measured — those are the next gates. The repo is honest about that, and the deck describes only what is actually built.",
]

OPTIONAL_MODEL = "In this recording the Whisper model is not staged, so I am using the browser fallback. No inference accuracy is being claimed."
OPTIONAL_TRANSCRIPT = "Synthetic transcript used for flow demonstration only."

EXTRAS = [
    "A clear Telugu report becomes structured fields for review.",
    "When details are unclear, the app asks a focused question instead of guessing.",
    "A combined activity phrase maps to valid options, visible as checkboxes before confirmation.",
    "Workers can mix languages; the result is still an editable draft for review.",
]


def write(name: str, lines: list[str], tld: str = "co.in") -> None:
    text = "\n\n".join(lines)
    path = OUT / name
    gTTS(text=text, lang="en", tld=tld, slow=False).save(str(path))
    print(f"WROTE {path} ({path.stat().st_size} bytes, tld={tld})")


def main() -> None:
    full = [
        CORE[0], CORE[1], CORE[2], OPTIONAL_MODEL, CORE[3], OPTIONAL_TRANSCRIPT,
        CORE[4], CORE[5], CORE[6], CORE[7],
    ] + EXTRAS
    write("video-walkthrough-main-gtts.mp3", CORE)
    write("video-walkthrough-full-gtts.mp3", full)
    # Optional US-accent variant for comparison.
    write("video-walkthrough-main-gtts-us.mp3", CORE, tld="com")


if __name__ == "__main__":
    main()
