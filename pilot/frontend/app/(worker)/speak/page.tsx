'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import SimpleRecorder from '@/components/worker/SimpleRecorder';
import { api } from '@/lib/api';
import {
  BROWSER_PROVIDER_ID,
  MANUAL_PROVIDER_ID,
  buildAsrUiProviders,
  describeProviderAvailability,
  isBrowserProvider,
  isManualProvider,
  isServerProvider,
  normalizeProviderId,
  pickDefaultAsrProvider,
  providerReadyForTranscription,
  providerStatusText,
  runtimeState,
  shouldPollAsrStatus,
  type AsrUiProvider,
} from '@/lib/asr';
import type { AsrProviderRuntimeStatus } from '@/lib/types';
import { detectBrowserSpeechRecognition, errorMessage } from '@/lib/utils';
import { loadWorkflow, patchWorkflow } from '@/lib/workflow';

export default function SpeakPage() {
  const router = useRouter();
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [browserText, setBrowserText] = useState('');
  const [interim, setInterim] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [capsLoading, setCapsLoading] = useState(true);
  const [providers, setProviders] = useState<AsrUiProvider[]>(() => buildAsrUiProviders(null, false));
  const [selectedProvider, setSelectedProvider] = useState<string>(BROWSER_PROVIDER_ID);
  const [runtimeStatuses, setRuntimeStatuses] = useState<Record<string, AsrProviderRuntimeStatus | null | undefined>>({});
  const [statusLoading, setStatusLoading] = useState(false);
  const [recStatus, setRecStatus] = useState<'idle' | 'recording' | 'paused' | 'stopped'>('idle');
  const [sessionId, setSessionId] = useState<string | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    let active = true;
    async function loadCaps() {
      setCapsLoading(true);
      const browserSpeechSupported = detectBrowserSpeechRecognition();
      try {
        const caps = await api.capabilities();
        if (!active) return;
        const initialStatuses: Record<string, AsrProviderRuntimeStatus | null | undefined> = {};
        for (const p of caps.providers || []) {
          const id = normalizeProviderId(p.id);
          if ((caps as any).statuses?.[p.id]) initialStatuses[id] = (caps as any).statuses[p.id];
        }
        const built = buildAsrUiProviders(caps, browserSpeechSupported, initialStatuses);
        setProviders(built);
        setRuntimeStatuses(initialStatuses);
        const wf = loadWorkflow();
        const remembered = normalizeProviderId(wf.provider);
        const rememberedMatch = built.find((p) => normalizeProviderId(p.id) === remembered && p.available && p.configured);
        setSelectedProvider(rememberedMatch ? rememberedMatch.id : pickDefaultAsrProvider(built, caps));
      } catch {
        if (!active) return;
        const built = buildAsrUiProviders(null, browserSpeechSupported);
        setProviders(built);
        setSelectedProvider(pickDefaultAsrProvider(built, null));
      } finally {
        if (active) setCapsLoading(false);
      }
    }
    void loadCaps();
    return () => { active = false; };
  }, []);

  const selected = useMemo(() => providers.find((p) => normalizeProviderId(p.id) === normalizeProviderId(selectedProvider)) || providers[0], [providers, selectedProvider]);
  const selectedId = normalizeProviderId(selected?.id || selectedProvider);
  const effectiveSelected = useMemo(() => {
    if (!selected) return undefined;
    const status = runtimeStatuses[selectedId];
    const runtime = status ? { ...(selected.runtime || {}), ...status, status: status.status || status.state || selected.runtime?.status || selected.runtime?.state, state: status.state || status.status || selected.runtime?.state || selected.runtime?.status } : selected.runtime;
    return { ...selected, runtime } as AsrUiProvider;
  }, [selected, selectedId, runtimeStatuses]);

  useEffect(() => { patchWorkflow({ provider: selectedId }); }, [selectedId]);

  useEffect(() => {
    if (pollRef.current) { clearInterval(pollRef.current); pollRef.current = null; }
    const id = normalizeProviderId(selectedId);
    if (!isServerProvider(id)) return;
    let cancelled = false;
    async function fetchStatus() {
      setStatusLoading(true);
      try {
        const s = await api.asrStatus(id);
        if (cancelled) return;
        setRuntimeStatuses((prev) => ({ ...prev, [id]: s }));
        const terminal = !s || ['ready', 'error', 'unavailable'].includes(String(runtimeState(s) || '')) || !shouldPollAsrStatus(id, s);
        if (terminal && pollRef.current) { clearInterval(pollRef.current); pollRef.current = null; }
        else if (!terminal && !pollRef.current) { pollRef.current = setInterval(() => { void fetchStatus(); }, 4000); }
      } catch (err) {
        if (cancelled) return;
        setRuntimeStatuses((prev) => ({ ...prev, [id]: { provider: id, state: 'error', status: 'error', error: errorMessage(err) } }));
        if (pollRef.current) { clearInterval(pollRef.current); pollRef.current = null; }
      } finally {
        if (!cancelled) setStatusLoading(false);
      }
    }
    void fetchStatus();
    return () => { cancelled = true; if (pollRef.current) { clearInterval(pollRef.current); pollRef.current = null; } };
  }, [selectedId]);

  const capturedText = useMemo(() => [browserText, interim].filter(Boolean).join(' ').trim(), [browserText, interim]);

  function invalidateForNewRecording(nextSessionId: string) {
    setAudioBlob(null); setBrowserText(''); setInterim(''); setError(null); setSessionId(nextSessionId);
    patchWorkflow({
      recordingSessionId: nextSessionId, transcript: '', originalTranscript: '', transcriptMeta: undefined,
      extractions: [], gaps: [], ambiguities: [], answers: {}, corrections: {}, report: null, validation: null, draftId: undefined,
    });
  }

  async function submitTranscript(transcript: string, provider: string, meta: Record<string, unknown>) {
    const wf = loadWorkflow();
    patchWorkflow({
      recordingSessionId: sessionId || wf.recordingSessionId, provider, language: (meta.language as string) || 'te-IN',
      transcript, originalTranscript: transcript, transcriptMeta: meta,
      extractions: [], gaps: [], ambiguities: [], answers: {}, corrections: {}, report: null, validation: null,
    });
    router.push('/review');
  }

  async function continueToReview() {
    setError(null);
    if (recStatus === 'recording' || recStatus === 'paused') { setError('రికార్డింగ్ ఆపిన తర్వాత కొనసాగించండి.'); return; }
    const wf = loadWorkflow();
    const provider = effectiveSelected;
    const providerId = normalizeProviderId(provider?.id || selectedProvider);

    if (isManualProvider(providerId)) {
      patchWorkflow({
        recordingSessionId: sessionId || wf.recordingSessionId, provider: MANUAL_PROVIDER_ID, language: 'te-IN',
        transcript: capturedText || wf.transcript || '', originalTranscript: capturedText || wf.originalTranscript || wf.transcript || '',
        transcriptMeta: { provider: 'manual', simulated: false, note: 'manual_transcript_entry' } as any,
        extractions: [], gaps: [], ambiguities: [], answers: {}, corrections: {}, report: null, validation: null,
      });
      router.push('/review');
      return;
    }

    if (isBrowserProvider(providerId)) {
      if (capturedText) {
        setBusy(true);
        try {
          const res = await api.transcribe({ provider: 'browser', text: capturedText, language: 'te-IN' });
          await submitTranscript((res.transcript || capturedText).toString(), res.provider || 'browser_web_speech', res as any);
        } catch {
          await submitTranscript(capturedText, 'browser_web_speech', { provider: 'browser_web_speech', simulated: false, source: 'browser_local' });
        } finally { setBusy(false); }
        return;
      }
      setError('దయచేసి ముందుగా మాట్లాడండి లేదా రికార్డ్ చేయండి.');
      return;
    }

    if (!provider || !provider.available || !provider.configured) { setError(`ASR provider unavailable. ${describeProviderAvailability(provider as any)}`); return; }
    if (!providerReadyForTranscription(provider)) { setError('ASR provider సిద్ధంగా లేదు. దయచేసి వేచి చూడండి లేదా మరో provider ఎంచుకోండి.'); return; }
    if (!audioBlob) { setError(capturedText ? 'ఈ provider ఆడియో transcription కోసం రికార్డ్ అవసరం. లేదా Browser Web Speech ఎంచుకోండి.' : 'దయచేసి ముందుగా రికార్డ్ చేయండి.'); return; }

    setBusy(true);
    try {
      const res = await api.transcribe({
        provider: (effectiveSelected?.raw?.id as string) || providerId,
        audioBlob,
        filename: `recording.${(audioBlob.type.split('/')[1] || 'webm').split(';')[0]}`,
        language: 'te-IN',
      });
      const transcript = (res.transcript || '').toString();
      if (!transcript.trim()) {
        setError('మాటలు స్పష్టంగా గుర్తించలేకపోయాం. మళ్ళీ ప్రయత్నించండి.');
        patchWorkflow({ recordingSessionId: sessionId || wf.recordingSessionId, provider: providerId, transcriptMeta: res as any, transcript: '', originalTranscript: '', extractions: [], gaps: [], ambiguities: [], answers: {}, corrections: {}, report: null, validation: null });
        return;
      }
      await submitTranscript(transcript, res.provider || providerId, res as any);
    } catch (err) {
      setError(`Transcription failed. ${errorMessage(err)}`);
    } finally { setBusy(false); }
  }

  const canContinue = !busy && recStatus !== 'recording' && recStatus !== 'paused';
  const effective = effectiveSelected;
  const primaryLabel = effective?.id === 'faster_whisper' ? 'Local Whisper' : effective?.label || 'Speech recognition';

  return (
    <div className="stack-lg">
      <section className="card stack" style={{ gap: 10 }}>
        <p className="progress">Step 1 of 4</p>
        <h1>మాట్లాడండి</h1>
        <p className="muted">ఈ రోజు జరిగిన పని సహజంగా చెప్పండి. వివరాలు తర్వాత సమీక్షించవచ్చు.</p>
        <div className="small muted" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <span className="pill pill-info">{primaryLabel}</span>
          {statusLoading && <span>Checking status…</span>}
          {effective && providerStatusText(effective) && <span>{providerStatusText(effective)}</span>}
        </div>
      </section>

      <SimpleRecorder
        language="te-IN"
        onRecordingStart={invalidateForNewRecording}
        onStatusChange={setRecStatus}
        onRecorded={(blob) => { setAudioBlob(blob); setError(null); }}
        onTranscript={(finalText, interimText) => { setBrowserText(finalText); setInterim(interimText); }}
      />

      {error && <div className="notice notice-error" role="alert"><strong>గమనించండి</strong><div>{error}</div></div>}

      <section className="card stack">
        <button type="button" className="btn btn-primary" onClick={continueToReview} disabled={!canContinue}>
          {busy ? 'Processing…' : 'Continue to review'}
        </button>
        <p className="small muted center">
          {recStatus === 'recording' || recStatus === 'paused'
            ? 'ముందుగా రికార్డింగ్ ఆపండి.'
            : 'మీ మాటలు transcript గా మారిన తర్వాత, మీరు సరిచూడవచ్చు, మార్చవచ్చు, అవసరమైన వివరాలు మాత్రమే నిర్ధారించవచ్చు.'}
        </p>
      </section>

      <details className="simple">
        <summary>Speech recognition options</summary>
        <div className="stack" style={{ marginTop: 14 }}>
          {capsLoading && <div className="small muted">Loading providers…</div>}
          <div className="stack" role="radiogroup" aria-label="ASR provider selection">
            {providers.map((p) => {
              const id = normalizeProviderId(p.id);
              const merged = id === selectedId && effective ? effective : p;
              const state = runtimeState(merged.runtime);
              const checked = id === selectedId;
              const unavailable = !merged.available || !merged.configured;
              return (
                <label key={id} className="field-item" style={{ display: 'block', cursor: 'pointer', borderColor: checked ? 'var(--primary)' : undefined, background: checked ? 'var(--primary-soft)' : undefined }}>
                  <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                    <input type="radio" name="asr-provider" value={id} checked={checked} onChange={() => { setSelectedProvider(id); setError(null); }} style={{ width: 20, height: 20, marginTop: 4, flex: '0 0 auto' }} />
                    <div className="stack" style={{ gap: 2, flex: 1 }}>
                      <div className="field-head" style={{ marginBottom: 0 }}>
                        <div><strong>{merged.label}</strong> {id === 'faster_whisper' && <span className="pill pill-ok">Recommended</span>}</div>
                        <span className={`pill ${unavailable ? 'pill-warn' : state === 'error' ? 'pill-warn' : 'pill-ok'}`}>{unavailable ? 'Unavailable' : state ? String(state) : 'Available'}</span>
                      </div>
                      <div className="small muted">{merged.description}</div>
                    </div>
                  </div>
                </label>
              );
            })}
          </div>
          <p className="small muted">Speech recognition can make mistakes. Review transcript and report details before confirming.</p>
        </div>
      </details>
    </div>
  );
}
