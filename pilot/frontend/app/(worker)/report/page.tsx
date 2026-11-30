'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import type { Extraction, PilotReport, Validation } from '@/lib/types';
import { coerceLike, displayValue, errorMessage, labelFor, newIdempotencyKey, stringifyValue, teLabelFor, detectBrowserSpeechRecognition } from '@/lib/utils';
import { formatValidationMessages, isConfirmedSampleResponse } from '@/lib/confirmation';
import { loadWorkflow, patchWorkflow } from '@/lib/workflow';

type FieldSpec = {
  id: string;
  type?: string;
  options?: Array<{ value: string; label_te?: string; label_en?: string } | string>;
};

function normToken(v: unknown): string {
  return String(v ?? '').trim().toLowerCase().replace(/[-\s]+/g, '_');
}

function optionItems(spec?: FieldSpec): Array<{ value: string; label: string }> {
  const opts = spec?.options || [];
  return opts.map((o) => {
    if (typeof o === 'string') return { value: o, label: o };
    const value = String(o.value);
    const label = [o.label_te, o.label_en].filter(Boolean).join(' / ') || value;
    return { value, label };
  });
}

function canonicalizeEnumValue(spec: FieldSpec | undefined, raw: unknown): string {
  if (!spec || !['enum', 'enum_list'].includes(spec.type || '')) return stringifyValue(raw);
  const opts = optionItems(spec);
  const lookup = new Map<string, string>();
  for (const o of opts) {
    lookup.set(normToken(o.value), o.value);
    lookup.set(normToken(o.label), o.value);
    for (const part of o.label.split('/').map((s) => s.trim()).filter(Boolean)) lookup.set(normToken(part), o.value);
  }
  const alias: Record<string, string[]> = {
    pre_school: ['preschool', 'class', 'ప్రీ_స్కూల్', 'ప్రీస్కూల్'],
    nutrition: ['meal', 'food', 'భోజనం', 'ఆహారం', 'పోషణ', 'న్యూట్రిషన్'],
    health_check: ['health', 'checkup', 'ఆరోగ్య_తనిఖీ', 'హెల్త్_చెక్', 'ఆరోగ్య_పరీక్ష'],
    weighing: ['weight', 'బరువు', 'తూకం', 'బరువు_కొలత'],
    home_visit: ['homevisit', 'visit', 'ఇంటి_సందర్శన', 'గృహ_సందర్శన'],
  };
  for (const o of opts) for (const a of alias[o.value] || []) lookup.set(normToken(a), o.value);
  const s = stringifyValue(raw).trim();
  const direct = lookup.get(normToken(s));
  if (direct) return direct;
  const token = normToken(s);
  const hits: string[] = [];
  for (const [k, canon] of lookup.entries()) {
    if (k.length >= 3 && (k === token || token.includes(k) || k.includes(token)) && !hits.includes(canon)) hits.push(canon);
  }
  if (hits.length === 1) return hits[0];
  return s;
}

function canonicalizeEnumList(spec: FieldSpec | undefined, raw: unknown): string[] {
  if (!spec) return Array.isArray(raw) ? raw.map(String) : stringifyValue(raw).split(',').map(s => s.trim()).filter(Boolean);
  const opts = optionItems(spec);
  const arr = Array.isArray(raw)
    ? raw
    : stringifyValue(raw)
        .split(/[,;/&+\n]+|\s+(?:and|అండ్|మరియు)\s+/i)
        .map((s) => s.trim())
        .filter(Boolean);
  const out: string[] = [];
  for (const item of arr) {
    const c = canonicalizeEnumValue(spec, item);
    if (opts.some(o => o.value === c)) {
      if (!out.includes(c)) out.push(c);
      continue;
    }
    // expand combined text into multiple known options
    const token = normToken(c);
    let matchedAny = false;
    for (const o of opts) {
      const keys = [o.value, o.label, ...o.label.split('/').map(p => p.trim())].map(normToken).filter(k => k.length >= 3);
      if (keys.some(k => token.includes(k)) && !out.includes(o.value)) { out.push(o.value); matchedAny = true; }
    }
    if (!matchedAny && c && !out.includes(c)) out.push(c);
  }
  // final fallback on whole string
  if (out.length === 0 && typeof raw === 'string') {
    const token = normToken(raw);
    for (const o of opts) {
      const keys = [o.value, o.label, ...o.label.split('/').map(p => p.trim())].map(normToken).filter(k => k.length >= 3);
      if (keys.some(k => token.includes(k)) && !out.includes(o.value)) out.push(o.value);
    }
  }
  return out;
}

export default function ReportPage() {
  const router = useRouter();
  const [transcript, setTranscript] = useState('');
  const [original, setOriginal] = useState('');
  const [extractions, setExtractions] = useState<Extraction[]>([]);
  const [gaps, setGaps] = useState<string[]>([]);
  const [ambiguities, setAmbiguities] = useState<string[]>([]);
  const [answers, setAnswers] = useState<Record<string, unknown>>({});
  const [values, setValues] = useState<Record<string, string>>({});
  const [fieldSpecs, setFieldSpecs] = useState<Record<string, FieldSpec>>({});
  const [confirmChecked, setConfirmChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<PilotReport | null>(null);
  const [validation, setValidation] = useState<Validation | null>(null);
  const [validationDetails, setValidationDetails] = useState<string[]>([]);
  const [listeningField, setListeningField] = useState<string | null>(null);
  const [confirmKey] = useState(() => newIdempotencyKey('confirm'));

  useEffect(() => {
    const wf = loadWorkflow();
    if (!wf.transcript && (wf.extractions || []).length === 0) { router.replace('/'); return; }
    setTranscript(wf.transcript || '');
    setOriginal(wf.originalTranscript || '');
    setExtractions(wf.extractions || []);
    setGaps(wf.gaps || []);
    setAmbiguities(wf.ambiguities || []);
    setAnswers(wf.answers || {});
    setReport(wf.report || null);
    setValidation(wf.validation || null);
    const init: Record<string, string> = {};
    (wf.extractions || []).forEach((ex) => {
      const c = wf.corrections?.[ex.field_id];
      init[ex.field_id] = c != null ? stringifyValue(c) : stringifyValue(ex.value);
    });
    Object.entries(wf.answers || {}).forEach(([k, v]) => { if (init[k] == null || init[k] === '') init[k] = stringifyValue(v); });
    setValues(init);
    void (async () => {
      try {
        const cfg = await api.fieldsConfig();
        const specs: Record<string, FieldSpec> = {};
        for (const f of (cfg?.fields || [])) specs[f.id] = f;
        setFieldSpecs(specs);
        setValues((prev) => {
          const next = { ...prev };
          for (const [fid, val] of Object.entries(next)) {
            const spec = specs[fid];
            if (spec?.type === 'enum_list') next[fid] = canonicalizeEnumList(spec, val).join(', ');
            else if (spec?.type === 'enum') next[fid] = canonicalizeEnumValue(spec, val);
          }
          return next;
        });
      } catch { /* keep plain inputs */ }
    })();
  }, [router]);

  const missing = useMemo(() => {
    const known = new Set([...Object.keys(values).filter(k => (values[k] ?? '').toString().trim() !== ''), ...Object.keys(answers || {})]);
    return (gaps || []).filter(g => !known.has(g));
  }, [gaps, values, answers]);
  const uncertain = ambiguities || [];

  function onValueChange(fieldId: string, value: string) {
    setValues((prev) => ({ ...prev, [fieldId]: value }));
    const wf = loadWorkflow();
    patchWorkflow({ corrections: { ...(wf.corrections || {}), [fieldId]: value }, report: null, validation: null });
    setConfirmChecked(false);
  }

  function toggleEnumListValue(fieldId: string, optionValue: string) {
    const spec = fieldSpecs[fieldId];
    const current = canonicalizeEnumList(spec, values[fieldId] ?? '');
    const next = current.includes(optionValue) ? current.filter((v) => v !== optionValue) : [...current, optionValue];
    onValueChange(fieldId, next.join(', '));
  }

  function speakToField(fieldId: string) {
    if (!detectBrowserSpeechRecognition()) {
      setError('ఈ browser లో voice input అందుబాటులో లేదు. దయచేసి టైప్ చేయండి / ఎంచుకోండి. / Voice input not supported.');
      return;
    }
    const w = window as any;
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor) return;
    try {
      const rec = new Ctor();
      rec.lang = 'te-IN';
      rec.interimResults = false;
      rec.continuous = false;
      setListeningField(fieldId);
      rec.onresult = (ev: any) => {
        const txt = (ev?.results?.[0]?.[0]?.transcript || '').trim();
        if (!txt) return;
        const spec = fieldSpecs[fieldId];
        if (spec?.type === 'enum_list') {
          const mapped = canonicalizeEnumValue(spec, txt);
          const opts = optionItems(spec).map(o => o.value);
          if (opts.includes(mapped)) toggleEnumListValue(fieldId, mapped);
          else onValueChange(fieldId, txt); // keep for manual review; backend will validate
        } else if (spec?.type === 'enum') {
          onValueChange(fieldId, canonicalizeEnumValue(spec, txt));
        } else {
          onValueChange(fieldId, txt);
        }
      };
      rec.onerror = () => setListeningField(null);
      rec.onend = () => setListeningField(null);
      rec.start();
    } catch {
      setListeningField(null);
      setError('Voice input ప్రారంభించలేకపోయాం. / Could not start voice input.');
    }
  }

  async function onConfirm() {
    if (!confirmChecked) { setError('దయచేసి నిర్ధారణ checkbox ఎంచుకోండి. / Please confirm before creating the sample report.'); return; }
    setBusy(true); setError(null); setValidationDetails([]);
    try {
      const wf = loadWorkflow();
      const corrections: Record<string, unknown> = {};
      extractions.forEach((ex) => {
        const raw = values[ex.field_id] ?? stringifyValue(ex.value);
        const spec = fieldSpecs[ex.field_id];
        const normalized = spec?.type === 'enum_list' ? canonicalizeEnumList(spec, raw) : spec?.type === 'enum' ? canonicalizeEnumValue(spec, raw) : raw;
        corrections[ex.field_id] = coerceLike(Array.isArray(normalized) ? normalized.join(', ') : String(normalized), ex.value);
      });
      const mergedAnswers: Record<string, unknown> = { ...(wf.answers || {}), ...answers };
      for (const [k, v] of Object.entries(mergedAnswers)) {
        const spec = fieldSpecs[k];
        if (spec?.type === 'enum_list') mergedAnswers[k] = canonicalizeEnumList(spec, v);
        else if (spec?.type === 'enum') mergedAnswers[k] = canonicalizeEnumValue(spec, v);
      }
      const profile = wf.workerProfile;
      const payload = {
        extractions: extractions.map((ex) => {
          const raw = values[ex.field_id] ?? stringifyValue(ex.value);
          const spec = fieldSpecs[ex.field_id];
          const normalized = spec?.type === 'enum_list' ? canonicalizeEnumList(spec, raw) : spec?.type === 'enum' ? canonicalizeEnumValue(spec, raw) : coerceLike(raw, ex.value);
          return { ...ex, value: normalized };
        }),
        answers: mergedAnswers,
        corrections,
        scenario_id: wf.scenarioId,
        idempotency_key: confirmKey,
        transcript,
        original_transcript: original,
        draft_id: wf.draftId,
        worker: profile ? { worker_code: profile.worker_code, centre_code: profile.centre_code } : undefined,
        explicit_confirmation: true,
        sample_report: true,
        meta: { worker_code: profile?.worker_code, centre_code: profile?.centre_code, report_date: (mergedAnswers as any)?.report_date },
      };
      const res = await api.confirm(payload);
      const respValidation = (res as any)?.validation ?? null;
      const respDraftId = (res as any)?.draft_id || wf.draftId;
      setValidation(respValidation);
      if (isConfirmedSampleResponse(res as any)) {
        const rep = { ...res.report, sample: true, label: (res.report as any).label || 'Experimental sample report (not official, not submitted)' } as PilotReport;
        setReport(rep);
        patchWorkflow({ report: rep, validation: respValidation, answers: mergedAnswers, corrections, transcript, originalTranscript: original, draftId: respDraftId });
        router.push('/done');
        return;
      }
      const draftReport = (res as any)?.report ? ({ ...(res as any).report, sample: true, label: ((res as any).report?.label || 'Experimental draft (not confirmed, not official, not submitted)') } as PilotReport) : null;
      setReport(draftReport);
      setConfirmChecked(false);
      const msgs = formatValidationMessages(respValidation);
      setValidationDetails(msgs.details);
      setError(`${msgs.te}\n${msgs.en}`);
      patchWorkflow({ report: draftReport, validation: respValidation, answers: mergedAnswers, corrections, transcript, originalTranscript: original, draftId: respDraftId });
    } catch (e) {
      setError(`నమూనా నివేదిక నిర్ధారించబడలేదు. మళ్ళీ ప్రయత్నించండి. (${errorMessage(e)})`);
    } finally { setBusy(false); }
  }

  const allFieldIds = Array.from(new Set([...extractions.map(e => e.field_id), ...gaps, ...ambiguities, ...Object.keys(answers || {})]));

  return (
    <div className="stack-lg">
      <section className="card stack">
        <p className="progress">దశ 4 / 4 • Review &amp; confirm</p>
        <h1>సమీక్షించి నిర్ధారించండి</h1>
        <p className="muted">కింద వివరాలు సరిచూడండి. తప్పు ఉంటే టైప్ చేయండి, ఎంపిక చేయండి, లేదా 🎤 నొక్కి చెప్పండి. చివరిలో explicit confirmation తర్వాత మాత్రమే sample report save అవుతుంది.</p>
      </section>

      <div className="notice notice-info" style={{ background: 'var(--surface-soft)', borderColor: 'var(--border)', color: 'var(--muted)' }}>
        <div className="small">Sample report for review. Not official and not submitted to any government system.</div>
      </div>

      {(missing.length > 0 || uncertain.length > 0) && (
        <div className="notice notice-info" role="status">
          <strong>శ్రద్ధ అవసరం / Needs attention</strong>
          {missing.length > 0 && <div>లేని వివరాలు: {missing.map((f) => teLabelFor(f) || labelFor(f)).join(', ')}</div>}
          {uncertain.length > 0 && <div>స్పష్టత అవసరం: {uncertain.map((f) => teLabelFor(f) || labelFor(f)).join(', ')}</div>}
        </div>
      )}

      <section className="card stack">
        <h2>నివేదిక వివరాలు</h2>
        {allFieldIds.length === 0 && <p className="muted">వివరాలు లేవు. వెనక్కి వెళ్లి మాట్లాడండి లేదా transcript సమీక్షించండి.</p>}
        <div className="field-list">
          {allFieldIds.map((fid) => {
            const spec = fieldSpecs[fid];
            const val = values[fid] ?? stringifyValue(answers?.[fid]) ?? '';
            const isMissing = missing.includes(fid);
            const isUncertain = uncertain.includes(fid);
            const isEnumList = spec?.type === 'enum_list';
            const selected = isEnumList ? canonicalizeEnumList(spec, val) : [];
            return (
              <div className="field-item" key={fid}>
                <div className="field-head">
                  <div>
                    <div style={{ fontWeight: 700 }}>{teLabelFor(fid) || labelFor(fid)}</div>
                    <div className="small muted">{labelFor(fid)}</div>
                  </div>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    {isMissing ? <span className="pill pill-warn">ఖాళీ</span> : isUncertain ? <span className="pill pill-info">సరిచూడండి</span> : <span className="pill pill-ok">OK</span>}
                    <button type="button" className="btn btn-secondary" style={{ minHeight: 40, width: 'auto', padding: '6px 10px' }} onClick={() => speakToField(fid)} aria-label={`Speak value for ${labelFor(fid)}`}>
                      {listeningField === fid ? 'వింటోంది…' : '🎤'}
                    </button>
                  </div>
                </div>

                {isEnumList ? (
                  <div className="choice-list" role="group" aria-label={labelFor(fid)}>
                    {optionItems(spec).map((opt) => {
                      const checked = selected.includes(opt.value);
                      return (
                        <label key={opt.value} className="checkbox-row" style={{ border: '1px solid #eee', borderRadius: 10, padding: '8px 10px' }}>
                          <input type="checkbox" checked={checked} onChange={() => toggleEnumListValue(fid, opt.value)} />
                          <span>{opt.label}</span>
                        </label>
                      );
                    })}
                  </div>
                ) : spec?.type === 'enum' ? (
                  <select id={`f-${fid}`} value={canonicalizeEnumValue(spec, val)} onChange={(e) => onValueChange(fid, e.target.value)}>
                    <option value="">ఎంచుకోండి / Select</option>
                    {optionItems(spec).map((opt) => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                  </select>
                ) : (
                  <>
                    <label className="visually-hidden" htmlFor={`f-${fid}`}>{teLabelFor(fid) || labelFor(fid)}</label>
                    <input id={`f-${fid}`} type="text" value={val} onChange={(e) => onValueChange(fid, e.target.value)} placeholder="విలువ టైప్ చేయండి లేదా 🎤 నొక్కండి" />
                  </>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <details className="simple">
        <summary>Transcript చూడండి / Edit transcript</summary>
        <div className="transcript-box" lang="te" style={{ marginTop: 10 }}>{transcript || '—'}</div>
        <div className="btn-row btn-row-inline" style={{ marginTop: 10 }}>
          <Link href="/review" className="btn btn-secondary">Transcript సరిచేయండి</Link>
        </div>
      </details>

      {error && (
        <div className="notice notice-error" role="alert">
          <strong>నిర్ధారించబడలేదు / Not confirmed</strong>
          <div style={{ whiteSpace: 'pre-wrap' }}>{error}</div>
          {validationDetails.length > 0 && (
            <ul style={{ marginTop: 8, marginBottom: 0, paddingLeft: 18 }}>
              {validationDetails.map((d, i) => <li key={i}>{d}</li>)}
            </ul>
          )}
        </div>
      )}

      <section className="card stack">
        <label className="checkbox-row">
          <input type="checkbox" checked={confirmChecked} onChange={(e) => setConfirmChecked(e.target.checked)} />
          <span><strong>నేను వివరాలు సరిచూశాను.</strong> I reviewed these details and confirm this sample report. (Not official, not submitted)</span>
        </label>
        <button type="button" className="btn btn-primary" onClick={onConfirm} disabled={busy}>
          {busy ? 'ప్రాసెస్ చేస్తోంది…' : 'నిర్ధారించి sample report తయారు చేయండి'}
        </button>
      </section>

      <div className="btn-row btn-row-inline">
        <Link href="/questions" className="btn btn-secondary">ప్రశ్నలకు తిరిగి</Link>
        <Link href="/review" className="btn btn-secondary">Transcript కు తిరిగి</Link>
      </div>
    </div>
  );
}
