# Walkthrough narration audio (local, generated)

These files are **generated text-to-speech**, not a human recording. They are local only and gitignored (`pilot/**/*.wav`, `*.mp3`).

Regenerate the recommended gTTS tracks (more natural):

```powershell
py -3 pilot\scripts\generate_narration_gtts.py
```

Regenerate the original Windows SAPI tracks (more robotic):

```powershell
PowerShell -NoProfile -ExecutionPolicy Bypass -File D:\GramVaani\pilot\scripts\generate_narration.ps1
```

Regenerate narration timed to the recorded video:

```powershell
py -3 pilot\scripts\generate_narration_for_recording.py
```

| File | Contents | Duration |
|---|---|---|
| `video-matched-gtts.mp3` | **Use for the recorded video.** Narration placed at the exact screens shown in `export-1796045694862.mp4` | 5:43 |
| `video-walkthrough-main-gtts.mp3` | 8 core paragraphs, natural gTTS voice | ~2:36 |
| `video-walkthrough-full-gtts.mp3` | **Recommended.** Core + fallback lines + 4 multi-example lines | ~3:13 |
| `video-walkthrough-main-gtts-us.mp3` | Same as main with US English accent | ~2:36 |
| `video-walkthrough-main.wav` / `.mp3` | Original Windows SAPI voice | ~2:40 |
| `video-walkthrough-full.wav` / `.mp3` | Original Windows SAPI voice, full script | ~3:24 |

**Quick preview:** a local web page with playable controls is provided at `preview.html`. If the audio server is running, open `http://127.0.0.1:8765/preview.html`. To start it:

```powershell
py -3 -m http.server 8765 --bind 127.0.0.1 --directory D:\GramVaani\pilot\docs\narration
```

Or open the files directly in Windows Media Player / your default audio player.

Voices: gTTS (`en`, `tld=co.in` for the recommended tracks; `tld=com` for US accent) and Microsoft Zira Desktop (en-US), rate -1, for the original tracks.  
Script source: `pilot/docs/VIDEO_WALKTHROUGH_SCRIPT_2026-11-30.md`.  
Demo examples: `pilot/docs/DEMO_SCENARIOS_2026-11-30.md`.

If you use this audio in the submitted video, describe it as narrated text-to-speech in the video description. Do not present it as a human worker or as evidence of real speech recognition.
