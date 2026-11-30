'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { coerceLike, errorMessage, stringifyValue } from '@/lib/utils';
import { loadWorkflow, patchWorkflow } from '@/lib/workflow';

export default function ReviewPage() {
  const router = useRouter();
  const [text, setText] = useState('');
  const [original, setOriginal] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const wf = loadWorkflow();
    setText(wf.transcript || '');
    setOriginal(wf.originalTranscript || '');
  }, []);

  async function onContinue() {
    const transcript = text.trim();
    if (!transcript) { setError('Transcript ఖాళీగా ఉంది. దయచేసి మాట్లాడండి లేదా టైప్ చేయండి.'); return; }
    setBusy(true);
    setError(null);
    try {
      const wf = loadWorkflow();
      patchWorkflow({ transcript, originalTranscript: original || wf.originalTranscript || transcript });
      const res = await api.extract(transcript, wf.scenarioId);
      const exs = res.extractions || [];
      const corrections: Record<string, unknown> = {};
      exs.forEach((ex) => { corrections[ex.field_id] = coerceLike(stringifyValue(ex.value), ex.value); });
      patchWorkflow({
        transcript, originalTranscript: original || transcript,
        extractions: exs, gaps: res.gaps || [], ambiguities: res.ambiguities || [],
        corrections, answers: {}, report: null, validation: null,
      });
      router.push('/questions');
    } catch (err) {
      setError(`Could not process transcript. ${errorMessage(err)}`);
    } finally { setBusy(false); }
  }

  return (
    <div className="stack-lg">
      <section className="card stack">
        <p className="progress">Step 2 of 4</p>
        <h1>Review transcript</h1>
        <p className="muted">Check the transcript below. Correct any names, numbers, dates, or words before continuing.</p>
      </section>

      <section className="card stack">
        <label className="label" htmlFor="transcript">Transcript</label>
        <textarea
          id="transcript"
          lang="te"
          value={text}
          onChange={(e) => {
            const v = e.target.value;
            setText(v);
            patchWorkflow({ transcript: v, report: null, validation: null, extractions: [], gaps: [], ambiguities: [], answers: {}, corrections: {} });
          }}
          placeholder="Your transcript appears here."
        />
      </section>

      {original && original !== text && (
        <details className="simple">
          <summary>View original transcript</summary>
          <div className="transcript-box" lang="te" style={{ marginTop: 10 }}>{original}</div>
          <button type="button" className="btn btn-secondary" style={{ marginTop: 10 }} onClick={() => setText(original)}>Restore original</button>
        </details>
      )}

      {error && <div className="notice notice-error" role="alert"><strong>Could not continue</strong><div>{error}</div></div>}

      <section className="stack">
        <button type="button" className="btn btn-primary" onClick={onContinue} disabled={busy}>{busy ? 'Processing…' : 'Continue'}</button>
        <div className="btn-row btn-row-inline">
          <Link href="/speak" className="btn btn-secondary">Record again</Link>
          <Link href="/" className="btn btn-secondary">Home</Link>
        </div>
      </section>
    </div>
  );
}
