import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import type { Summary } from '../types';
import { BubbleCard, EvidencePill, StatusPill } from './ui';

const anomaly = { none: { tone: 'good', text: 'No anomalies' }, review: { tone: 'warn', text: 'Under review' }, flagged: { tone: 'bad', text: 'Anomaly flagged' } } as const;

export function MeterSummary({ summary }: { summary: Summary }) {
  const delta = ((summary.monthKwh - summary.previousMonthKwh) / summary.previousMonthKwh) * 100;
  const Arrow = delta > 0 ? ArrowUpRight : ArrowDownRight;
  const a = anomaly[summary.anomaly];
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <BubbleCard tone="peach">
        <p className="text-sm text-ink/70">This month</p>
        <p className="mt-1 text-3xl font-extrabold">{summary.monthKwh.toFixed(1)} kWh</p>
        <p className="mt-2 flex items-center gap-1 text-xs font-semibold"><Arrow className="h-4 w-4" aria-hidden />{Math.abs(delta).toFixed(1)}% vs last month</p>
      </BubbleCard>
      <BubbleCard tone="sky">
        <p className="mb-3 text-sm text-ink/70">Anomaly status</p>
        <StatusPill tone={a.tone}>{a.text}</StatusPill>
      </BubbleCard>
      <BubbleCard tone="mint">
        <p className="mb-3 text-sm text-ink/70">Evidence integrity</p>
        <EvidencePill value={summary.evidence} />
        <p className="mt-2 text-xs text-ink/60">Updated {new Date(summary.updatedAt).toLocaleString()}</p>
      </BubbleCard>
    </div>
  );
}
