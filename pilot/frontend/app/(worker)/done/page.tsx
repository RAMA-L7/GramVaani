'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api, fetchExportBlob } from '@/lib/api';
import { displayValue, downloadJson, errorMessage, labelFor, teLabelFor } from '@/lib/utils';
import { loadWorkflow, patchWorkflow } from '@/lib/workflow';
import type { PilotReport, Validation } from '@/lib/types';
import { isConfirmedSampleReport } from '@/lib/confirmation';

export default function DonePage() {
  const router = useRouter();
  const [report, setReport] = useState<PilotReport | null>(null);
  const [validation, setValidation] = useState<Validation | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [draftId, setDraftId] = useState<string | undefined>();

  useEffect(() => {
    const wf = loadWorkflow();
    if (!wf.report) { router.replace('/report'); return; }
    setReport(wf.report);
    setValidation(wf.validation);
    if (wf.draftId) setDraftId(wf.draftId);
  }, [router]);

  const confirmed = isConfirmedSampleReport(report as any);

  async function saveDraft() {
    if (!report) return;
    setBusy('save'); setError(null); setMsg(null);
    try {
      const wf = loadWorkflow();
      const wasCompleted = isConfirmedSampleReport(report as any);
      const res = await api.saveDraft({
        draft_id: draftId || wf.draftId,
        transcript: wf.transcript,
        original_transcript: wf.originalTranscript,
        report,
        extractions: wf.extractions,
        answers: wf.answers,
        corrections: wf.corrections,
        meta: { sample: true, saved_from: 'worker_done', worker_code: wf.workerProfile?.worker_code, centre_code: wf.workerProfile?.centre_code, report_date: (report as any)?.report_date, status: wasCompleted ? 'corrected' : undefined },
      });
      const id = (res as any).id || (res as any).draft_id || (res as any).draft?.id;
      if (id) { setDraftId(id); patchWorkflow({ draftId: id }); }
      setMsg(wasCompleted ? 'Saved.' : 'Draft saved.');
    } catch (e) { setError(`Save failed. ${errorMessage(e)}`); }
    finally { setBusy(null); }
  }

  async function exportJson() {
    if (!report) return;
    setBusy('export'); setError(null); setMsg(null);
    const payload = report;
    try {
      const blob = await fetchExportBlob(payload as any);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = `gramvaani-report-${Date.now()}.json`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMsg('Downloaded.');
    } catch {
      downloadJson(`gramvaani-report-${Date.now()}.json`, payload);
      setMsg('Downloaded.');
    } finally { setBusy(null); }
  }

  if (!report) return null;
  const entries = Object.entries(report.fields || {});

  return (
    <div className="stack-lg">
      <section className={`card stack center ${confirmed ? 'card-soft' : ''}`} style={{ padding: '32px 24px' }}>
        <div style={{ width: 64, height: 64, borderRadius: 20, background: confirmed ? 'var(--ok-soft)' : 'var(--warn-soft)', color: confirmed ? 'var(--ok)' : '#92400e', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.8rem', margin: '0 auto' }} aria-hidden="true">
          {confirmed ? '✓' : '○'}
        </div>
        <h1>{confirmed ? 'Report ready' : 'Draft saved'}</h1>
        <p className="muted">{confirmed ? 'Your sample report has been confirmed and saved locally.' : 'This report is not confirmed yet. Review and confirm to complete it.'}</p>
        <p className="small muted">Sample report • Not official • Not submitted</p>
      </section>

      {!confirmed && (
        <div className="notice notice-error" role="alert">
          <strong>Confirmation required</strong>
          <div>Go back to review, fix any issues, and confirm explicitly.</div>
        </div>
      )}

      <section className="card stack">
        <h2>Report details</h2>
        <div className="field-list">
          {entries.map(([k, v]) => (
            <div className="field-item" key={k}>
              <div style={{ fontWeight: 650, color: 'var(--muted)', fontSize: '0.9rem' }}>{teLabelFor(k) || labelFor(k)}</div>
              <div style={{ fontSize: '1.1rem', marginTop: 4, fontWeight: 550 }}>{displayValue(v)}</div>
            </div>
          ))}
          {entries.length === 0 && <p className="muted">No details yet.</p>}
        </div>
      </section>

      <section className="stack">
        {msg && <div className="notice notice-ok">{msg}</div>}
        {error && <div className="notice notice-error">{error}</div>}
        <div className="btn-row btn-row-inline">
          <button type="button" className="btn btn-secondary" onClick={saveDraft} disabled={!!busy}>{busy === 'save' ? 'Saving…' : 'Save draft'}</button>
          <button type="button" className="btn btn-secondary" onClick={exportJson} disabled={!!busy}>{busy === 'export' ? 'Exporting…' : 'Export JSON'}</button>
        </div>
        <Link href="/report" className="btn btn-secondary">Edit report</Link>
        <Link href="/" className="btn btn-primary">Home</Link>
      </section>
    </div>
  );
}
