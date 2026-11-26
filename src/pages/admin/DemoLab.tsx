import { useState } from 'react';
import { Link } from 'react-router-dom';
import { adminApi, type ScenarioId, type ScenarioResult } from '../../services/adminApi';
import { BubbleCard, ErrorState, EvidencePill, LoadingSkeleton, PageHeader, pillButton, StatusPill } from '../../components/ui';
import { saveBlob } from '../../components/admin/bits';

const scenarios: { id: ScenarioId; title: string; text: string }[] = [
  { id: 'solar_drop', title: 'Legitimate solar-related drop', text: 'Usage falls after a declared solar installation.' },
  { id: 'incomplete_data', title: 'Incomplete meter data', text: 'Part of the stored reading series is missing.' },
  { id: 'altered_data', title: 'Altered stored data', text: 'Stored values no longer match the original record.' },
];

export default function DemoLab() {
  const [running, setRunning] = useState<ScenarioId | null>(null);
  const [result, setResult] = useState<ScenarioResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run(id: ScenarioId) {
    setRunning(id);
    setError(null);
    try { setResult(await adminApi.runScenario(id)); } catch (e) { setResult(null); setError(e instanceof Error ? e.message : 'The scenario failed.'); } finally { setRunning(null); }
  }

  return (
    <div className="space-y-5">
      <PageHeader title="Demo Lab" subtitle="Run a controlled scenario and follow it from the original record to the report." />
      <p role="note" className="rounded-2xl bg-peach p-3 text-sm font-semibold">Every scenario here is simulated. No real customer data is changed.</p>
      <div className="grid gap-4 md:grid-cols-3">
        {scenarios.map((s) => (
          <BubbleCard key={s.id} tone="sky"><h2 className="font-bold">{s.title}</h2><p className="mb-4 mt-1 text-sm text-ink/70">{s.text}</p><button className={pillButton} disabled={running !== null} onClick={() => void run(s.id)}>{running === s.id ? 'Running…' : 'Run scenario'}</button></BubbleCard>
        ))}
      </div>
      {running && <LoadingSkeleton className="h-40" />}
      {error && <ErrorState message={error} />}
      {result && !running && (
        <BubbleCard>
          <div className="mb-3 flex flex-wrap gap-2"><StatusPill tone="warn">Simulated</StatusPill><StatusPill tone="info">{result.source === 'backend' ? 'Returned by the backend' : 'Demo fixture, not a backend result'}</StatusPill></div>
          <ol className="space-y-3">{result.steps.map((s) => (
            <li key={s.stage} className="flex flex-wrap items-center gap-3 rounded-2xl bg-cloud p-3 text-sm"><span className="w-44 font-semibold capitalize">{s.stage.replace(/_/g, ' ')}</span>{s.status === 'info' ? <StatusPill tone="info">Recorded</StatusPill> : <EvidencePill value={s.status} />}<span className="flex-1 text-ink/70">{s.detail}</span></li>
          ))}</ol>
          <div className="mt-4 flex flex-wrap gap-3 text-sm font-semibold">
            {result.investigationId && <Link className="text-brand" to={`/admin/investigations/${result.investigationId}`}>Open investigation {result.investigationId}</Link>}
            {result.reportId && <button className="text-brand" onClick={() => void adminApi.downloadFile('reports', result.reportId!).then((b) => saveBlob(b, `scenario-${result.reportId}`)).catch((e: unknown) => setError(e instanceof Error ? e.message : 'The download failed.'))}>Download report</button>}
          </div>
        </BubbleCard>
      )}
    </div>
  );
}
