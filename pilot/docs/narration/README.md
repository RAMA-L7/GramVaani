# Walkthrough narration audio (local, generated)

These files are **generated text-to-speech**, not a human recording. They are local only and gitignored (`pilot/**/*.wav`, `*.mp3`). Regenerate with:

```powershell
PowerShell -NoProfile -ExecutionPolicy Bypass -File D:\GramVaani\pilot\scripts\generate_narration.ps1
```

| File | Contents | Duration |
|---|---|---|
| `video-walkthrough-main.wav` / `.mp3` | 8 core narration paragraphs (main walkthrough) | ~2:40 |
| `video-walkthrough-full.wav` / `.mp3` | Core + optional model/mic fallback lines + 4 multi-example lines | ~3:24 |

**Quick preview:** a local web page with playable controls is provided at `preview.html`. If the audio server is running, open `http://127.0.0.1:8765/preview.html`. To start it:

```powershell
py -3 -m http.server 8765 --bind 127.0.0.1 --directory D:\GramVaani\pilot\docs\narration
```

Or open the files directly in Windows Media Player / your default audio player.

Voice: Microsoft Zira Desktop (en-US), rate -1.  
Script source: `pilot/docs/VIDEO_WALKTHROUGH_SCRIPT_2026-11-30.md`.  
Demo examples: `pilot/docs/DEMO_SCENARIOS_2026-11-30.md`.

If you use this audio in the submitted video, describe it as narrated text-to-speech in the video description. Do not present it as a human worker or as evidence of real speech recognition.
