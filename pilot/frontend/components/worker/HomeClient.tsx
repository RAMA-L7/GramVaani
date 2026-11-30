'use client';

import { useRouter } from 'next/navigation';
import { patchWorkflow } from '@/lib/workflow';

export default function HomeClient() {
  const router = useRouter();

  function startNew() {
    patchWorkflow({
      transcript: '',
      originalTranscript: '',
      transcriptMeta: undefined,
      extractions: [],
      gaps: [],
      ambiguities: [],
      answers: {},
      corrections: {},
      report: null,
      validation: null,
      scenarioId: undefined,
      draftId: undefined,
      recordingSessionId: undefined,
      provider: undefined,
    });
    router.push('/speak');
  }

  return (
    <div className="stack-lg">
      <section className="card stack center" style={{ padding: '40px 24px' }}>
        <p className="progress">Voice reporting</p>
        <h1>నమస్కారం</h1>
        <p className="muted" style={{ fontSize: '1.1rem', maxWidth: 520, margin: '0 auto' }}>
          మీ రోజు నివేదికను మాట్లాడి నమోదు చేయండి. టైప్ చేయాల్సిన అవసరం లేదు.
        </p>
        <div style={{ marginTop: 12 }}>
          <button type="button" className="mic-cta" onClick={startNew} aria-label="Start speaking">
            <span className="mic-icon" aria-hidden="true">🎙</span>
            <span>మాట్లాడండి</span>
          </button>
        </div>
        <p className="small muted">Tap to start • తెలుగు లేదా Telugu + English</p>
      </section>

      <section className="card stack">
        <h2>ఎలా పని చేస్తుంది</h2>
        <div style={{ display: 'grid', gap: 14, marginTop: 4 }}>
          {[
            ['1', 'మాట్లాడండి', 'ఈ రోజు జరిగిన పని సహజంగా చెప్పండి.'],
            ['2', 'సమీక్షించండి', 'Transcript మరియు వివరాలు సరిచూసి అవసరమైతే మార్చండి.'],
            ['3', 'నిర్ధారించండి', 'మీరు నిర్ధారించిన తర్వాత మాత్రమే report save అవుతుంది.'],
          ].map(([n, title, desc]) => (
            <div key={n} style={{ display: 'flex', gap: 14, alignItems: 'flex-start' }}>
              <div style={{ width: 32, height: 32, borderRadius: 10, background: 'var(--primary-soft)', color: 'var(--primary-dark)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, flex: '0 0 auto' }}>{n}</div>
              <div><div style={{ fontWeight: 650 }}>{title}</div><div className="small muted">{desc}</div></div>
            </div>
          ))}
        </div>
      </section>

      <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
        <button type="button" className="btn btn-secondary" onClick={() => router.push('/history')}>చరిత్ర చూడండి</button>
      </div>
    </div>
  );
}
