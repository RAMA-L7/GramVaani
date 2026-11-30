# Generate English TTS narration for the GramVaani walkthrough video.
# Requires Windows PowerShell 5.1 with System.Speech (Microsoft Zira voice).
# Output WAV/MP3 files are local only and are gitignored.

Add-Type -AssemblyName System.Speech

$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$outDir = Join-Path $repoRoot 'pilot\docs\narration'
New-Item -ItemType Directory -Force -Path $outDir | Out-Null

$core = @(
  'GramVaani is a Telugu-first, voice-first reporting prototype for Anganwadi work. It is an experimental research tool. It produces local sample reports only — nothing here is official, submitted, or connected to any government system.',
  'Our desk research points to total documentation burden — paper registers around 51 to 82 minutes a day and app entry around 13 to 24. The original idea that app entry was the main problem was not supported. We have not observed a real workflow yet, so voice is still a hypothesis.',
  'The worker starts with one button and speaks naturally. There are no fields to fill first. Local faster-whisper is the preferred provider when its model is staged; browser speech, cloud HTTP and manual entry remain fallbacks. Runtime status is visible, and model downloads are blocked.',
  'Recording gives clear start, processing and stop states. The transcript comes back for review — and this is the critical design point: the transcript, not the raw audio, becomes the editable source of truth.',
  'The worker can correct speech-recognition mistakes, including numbers, names and dates. Only then do we extract fields. The extractor never invents values: missing or ambiguous items become short follow-up questions.',
  'Questions are focused on what is missing or unclear. On the review screen, any field can be corrected by typing or by voice, without restarting. Activity options are explicit choices, so free-form or combined labels are mapped to valid pilot options or left for the worker to choose.',
  'Explicit confirmation is mandatory. Without it, the report stays a draft and is never shown as confirmed. With it, the sample report is completed, saved locally, and can be exported. There is no submission anywhere.',
  'Automated tests and the local build pass. Real Whisper inference, physical microphone acceptance, Telugu accuracy and field impact are not measured — those are the next gates. The repo is honest about that, and the deck describes only what is actually built.'
)

$optionalModel = 'In this recording the Whisper model is not staged, so I am using the browser fallback. No inference accuracy is being claimed.'
$optionalTranscript = 'Synthetic transcript used for flow demonstration only.'

$extras = @(
  'A clear Telugu report becomes structured fields for review.',
  'When details are unclear, the app asks a focused question instead of guessing.',
  'A combined activity phrase maps to valid options, visible as checkboxes before confirmation.',
  'Workers can mix languages; the result is still an editable draft for review.'
)

function Build-Ssml([string[]]$lines) {
  $parts = New-Object System.Collections.Generic.List[string]
  $parts.Add('<speak version="1.0" xmlns="http://www.w3.org/2001/10/Synthesis" xml:lang="en-US">')
  foreach ($line in $lines) {
    $escaped = [System.Security.SecurityElement]::Escape($line)
    $parts.Add("<p>$escaped</p>")
    $parts.Add('<break time="900ms"/>')
  }
  $parts.Add('</speak>')
  return ($parts -join '')
}

function Write-Narration([string]$path, [string[]]$lines) {
  $synth = New-Object System.Speech.Synthesis.SpeechSynthesizer
  $synth.SelectVoice('Microsoft Zira Desktop')
  $synth.Rate = -1
  $synth.Volume = 100
  $synth.SetOutputToWaveFile($path)
  $synth.SpeakSsml((Build-Ssml $lines))
  $synth.Dispose()
  Write-Host "WROTE $path"
}

$fullLines = @(
  $core[0], $core[1], $core[2], $optionalModel, $core[3], $optionalTranscript,
  $core[4], $core[5], $core[6], $core[7]
) + $extras

Write-Narration (Join-Path $outDir 'video-walkthrough-main.wav') $core
Write-Narration (Join-Path $outDir 'video-walkthrough-full.wav') $fullLines

# Optional MP3 conversion when ffmpeg is available.
if (Get-Command ffmpeg -ErrorAction SilentlyContinue) {
  foreach ($name in @('video-walkthrough-main', 'video-walkthrough-full')) {
    $wav = Join-Path $outDir "$name.wav"
    $mp3 = Join-Path $outDir "$name.mp3"
    ffmpeg -hide_banner -loglevel error -i $wav -codec:a libmp3lame -b:a 128k $mp3 -y
    Write-Host "WROTE $mp3"
  }
}
