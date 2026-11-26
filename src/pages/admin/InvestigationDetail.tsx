import { useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { adminApi, caseStatuses, type CaseStatus } from '../../services/adminApi';
import { useAsync } from '../../hooks/useAsync';
import { BubbleCard, ErrorState, inputClass, LoadingSkeleton, PageHeader, pillButton } from '../../components/ui';
import { ConsumptionChart } from '../../components/ConsumptionChart';
import { SeverityPill, SigPill } from '../../components/admin/bits';

export default function InvestigationDetail() {
  const { id = '' } = useParams();
  const { data, error, loading, reload } = useAsync(() => adminApi.investigation(id), [id]);
  const [note, setNote] = useState('');
  const [failure, setFailure] = useState<string | null>(null);

  async function act(fn: () => Promise<void>) {
    setFailure(null);
    try {
      await fn();
      reload();
    } catch (e) {
      setFailure(e instanceof Error ? e.message : 'The change could not be saved.');
    }
  }
  const submitNote = (e: FormEvent) => { e.preventDefault(); if (note.trim()) void act(async () => { await adminApi.addNote(id, note.trim()); setNote(''); }); };

  if (loading) return <LoadingSkeleton className="h-96" />;
  if (error || !data) return <ErrorState message={error ?? 'Investigation not found.'} onRetry={reload} />;
  return (
    <div className="space-y-5">
      <p className="text-sm"><Link to="/admin/investigations" className="font-semibold text-brand">Back to investigations</Link></p>
      <PageHeader title={`${data.id} · ${data.meterId}`} subtitle={data.evidenceSummary} />
      {failure && <p role="alert" className="rounded-2xl bg-red-50 p-3 text-sm text-red-800">{failure}</p>}
      <div className="grid gap-5 lg:grid-cols-3">
        <BubbleCard className="lg:col-span-2"><h2 className="mb-3 font-bold">Consumption</h2><ConsumptionChart readings={data.readings} /></BubbleCard>
        <BubbleCard tone="peach">
          <h2 className="mb-2 font-bold">Assessment</h2>
          <p className="flex items-center gap-2 text-sm">Priority <SeverityPill value={data.priority} /></p>
          {data.assessment ? <p className="mt-3 text-sm">{data.assessment.label}<br /><span className="text-ink/60">Score {data.assessment.score} · {data.assessment.model}</span></p> : <p className="mt-3 text-sm text-ink/70">The backend has not returned a machine learning assessment for this case.</p>}
          <label className="mt-4 block text-sm font-semibold">Workflow status
            <select className={`${inputClass} mt-1`} value={data.status} onChange={(e) => void act(() => adminApi.setStatus(id, e.target.value as CaseStatus))}>{caseStatuses.map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}</select>
          </label>
        </BubbleCard>
      </div>
      <BubbleCard className="overflow-x-auto">
        <h2 className="mb-3 font-bold">Verified evidence</h2>
        {data.evidence.length === 0 ? <p className="text-sm text-ink/70">No evidence records are linked to this case.</p> : (
          <table className="w-full text-left text-sm"><caption className="sr-only">Evidence</caption><thead><tr className="text-ink/60"><th className="pb-2">Record</th><th>Hash</th><th>Signature</th><th>Provenance</th></tr></thead>
            <tbody>{data.evidence.map((e) => <tr key={e.id} className="border-t border-ink/5"><td className="py-2">{e.id}</td><td className="font-mono text-xs">{e.hash.slice(0, 16)}…</td><td><SigPill value={e.signature} /></td><td>{e.provenance}</td></tr>)}</tbody></table>
        )}
      </BubbleCard>
      <div className="grid gap-5 lg:grid-cols-2">
        <BubbleCard><h2 className="mb-3 font-bold">Timeline</h2><ol className="space-y-2 text-sm">{data.timeline.map((t, i) => <li key={i}><span className="text-ink/60">{new Date(t.at).toLocaleString()}</span> · {t.text}</li>)}</ol></BubbleCard>
        <BubbleCard><h2 className="mb-3 font-bold">Recommended next steps</h2><ul className="list-disc space-y-1 pl-5 text-sm">{data.nextSteps.map((s) => <li key={s}>{s}</li>)}</ul></BubbleCard>
      </div>
      <BubbleCard>
        <h2 className="mb-3 font-bold">Human review notes</h2>
        <ul className="mb-4 space-y-2 text-sm">{data.notes.length === 0 && <li className="text-ink/70">No notes yet.</li>}{data.notes.map((n, i) => <li key={i} className="rounded-2xl bg-cloud p-3"><span className="text-xs text-ink/60">{n.author} · {new Date(n.at).toLocaleString()}</span><br />{n.text}</li>)}</ul>
        <form onSubmit={submitNote} className="flex flex-wrap gap-3"><input aria-label="New note" className={`${inputClass} flex-1`} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add a review note" /><button className={pillButton}>Add note</button></form>
      </BubbleCard>
    </div>
  );
}
