'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { coerceByType, detectBrowserSpeechRecognition, errorMessage, labelFor, teLabelFor } from '@/lib/utils';
import { loadWorkflow, patchWorkflow } from '@/lib/workflow';
import type { ClarificationQuestion } from '@/lib/types';

export default function QuestionsPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [questions, setQuestions] = useState<ClarificationQuestion[]>([]);
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState('');
  const [answers, setAnswers] = useState<Record<string, unknown>>({});
  const [error, setError] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const recRef = useRef<any>(null);

  useEffect(() => {
    const wf = loadWorkflow();
    setAnswers(wf.answers || {});
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const res = await api.clarify(wf.gaps || [], wf.answers || {}, wf.transcript, wf.extractions || []);
        const qs = res.questions || [];
        setQuestions(qs);
        if (qs.length === 0) router.replace('/report');
      } catch (e) {
        setError(`Could not load questions. ${errorMessage(e)}`);
      } finally { setLoading(false); }
    }
    void load();
  }, [router]);

  const q = questions[index];
  const te = q ? (q.question_te || teLabelFor(q.field_id) || '') : '';
  const en = q ? (q.question_en || labelFor(q.field_id)) : '';

  function stopVoice() { try { recRef.current?.stop?.(); } catch {} setListening(false); }
  function startVoice() {
    if (!detectBrowserSpeechRecognition()) { setError('Voice input not supported in this browser. Please type your answer.'); return; }
    const w = window as any;
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor) return;
    try {
      const rec = new Ctor();
      rec.lang = 'te-IN'; rec.interimResults = false; rec.continuous = false;
      rec.onresult = (ev: any) => { const txt = ev?.results?.[0]?.[0]?.transcript || ''; if (txt) setAnswer(txt); };
      rec.onerror = () => setListening(false);
      rec.onend = () => setListening(false);
      recRef.current = rec; setListening(true); rec.start();
    } catch { setListening(false); setError('Could not start voice input.'); }
  }

  function submitCurrent() {
    if (!q) return;
    const isBool = q.type === 'boolean';
    const final = answer;
    if (!isBool && !final.trim()) { setError('Please provide an answer.'); return; }
    if (isBool && final === '') { setError('Please select an option.'); return; }
    const coerced = coerceByType(final, q.type);
    const next = { ...answers, [q.field_id]: coerced };
    setAnswers(next);
    patchWorkflow({ answers: next, report: null, validation: null });
    setAnswer(''); setError(null); stopVoice();
    if (index < questions.length - 1) setIndex(index + 1);
    else router.push('/report');
  }

  if (loading) return <div className="card stack center"><h1>Preparing questions…</h1><p className="muted">Checking for missing details.</p></div>;
  if (error && !q) return <div className="stack-lg"><div className="notice notice-error" role="alert"><strong>Could not load</strong><div>{error}</div></div><button type="button" className="btn btn-primary" onClick={() => router.push('/report')}>Continue to report</button></div>;
  if (!q) return null;

  const isBool = q.type === 'boolean';
  const options = (q.options && q.options.length > 0) ? q.options : null;

  return (
    <div className="stack-lg">
      <section className="card stack">
        <p className="progress">Step 3 of 4 • {index + 1} / {questions.length}</p>
        <h1 style={{ fontSize: '1.7rem' }}>{te || en}</h1>
        {te && en && te !== en && <p className="muted">{en}</p>}

        {isBool ? (
          <div className="choice-list" role="group" aria-label="Answer choices">
            <button type="button" className="btn choice-btn" aria-pressed={answer === 'true'} onClick={() => setAnswer('true')}>అవును / Yes</button>
            <button type="button" className="btn choice-btn" aria-pressed={answer === 'false'} onClick={() => setAnswer('false')}>కాదు / No</button>
          </div>
        ) : options ? (
          <div className="choice-list" role="group" aria-label="Answer choices">
            {options.map((o) => <button key={o} type="button" className="btn choice-btn" aria-pressed={answer === o} onClick={() => setAnswer(o)}>{o}</button>)}
          </div>
        ) : (
          <div className="stack">
            <label className="label" htmlFor="answer">Your answer</label>
            <input id="answer" type={q.type === 'integer' || q.type === 'number' ? 'number' : 'text'} inputMode={q.type === 'integer' || q.type === 'number' ? 'numeric' : 'text'} value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder="Type your answer" />
          </div>
        )}

        <div className="btn-row btn-row-inline">
          <button type="button" className="btn btn-secondary" onClick={listening ? stopVoice : startVoice}>{listening ? 'Stop' : '🎤 Speak answer'}</button>
          <button type="button" className="btn btn-primary" onClick={submitCurrent}>{index === questions.length - 1 ? 'Continue to review' : 'Next'}</button>
        </div>
        {error && <div className="notice notice-error" role="alert">{error}</div>}
      </section>
      <button type="button" className="btn btn-secondary" onClick={() => router.push('/report')}>Skip to review</button>
    </div>
  );
}
