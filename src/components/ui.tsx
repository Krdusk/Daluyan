import type { ReactNode } from 'react';
import { AlertTriangle, Inbox } from 'lucide-react';
import type { Evidence } from '../types';

export function BubbleCard({ children, className = '', tone = 'white' }: { children: ReactNode; className?: string; tone?: 'white' | 'peach' | 'sky' | 'mint' }) {
  const bg = { white: 'bg-white', peach: 'bg-peach', sky: 'bg-sky', mint: 'bg-mint' }[tone];
  return <section className={`${bg} rounded-[28px] p-5 shadow-bubble ${className}`}>{children}</section>;
}

const pillStyles = { good: 'bg-mint text-emerald-800', warn: 'bg-peach text-orange-800', bad: 'bg-red-100 text-red-800', info: 'bg-sky text-blue-800' };

export function StatusPill({ tone, children }: { tone: keyof typeof pillStyles; children: ReactNode }) {
  return <span className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${pillStyles[tone]}`}>{children}</span>;
}

export const evidenceLabel: Record<Evidence, { tone: keyof typeof pillStyles; text: string }> = {
  verified: { tone: 'good', text: 'Verified' },
  insufficient_evidence: { tone: 'warn', text: 'Insufficient evidence' },
  integrity_failure: { tone: 'bad', text: 'Integrity check failed' },
};

export function EvidencePill({ value }: { value: Evidence }) {
  const l = evidenceLabel[value];
  return <StatusPill tone={l.tone}>{l.text}</StatusPill>;
}

export function LoadingSkeleton({ className = 'h-32' }: { className?: string }) {
  return <div role="status" aria-label="Loading" className={`animate-pulse rounded-[28px] bg-white/80 ${className}`} />;
}

export function EmptyState({ title, hint }: { title: string; hint: string }) {
  return (
    <BubbleCard className="flex flex-col items-center py-10 text-center">
      <Inbox className="mb-3 h-8 w-8 text-brand" aria-hidden />
      <h3 className="font-semibold">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-ink/70">{hint}</p>
    </BubbleCard>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <BubbleCard tone="peach" className="flex flex-col items-center py-10 text-center" >
      <AlertTriangle className="mb-3 h-8 w-8 text-brand" aria-hidden />
      <h3 className="font-semibold">We could not load this</h3>
      <p role="alert" className="mt-1 max-w-sm text-sm text-ink/70">{message}</p>
      {onRetry && <button onClick={onRetry} className="mt-4 rounded-full bg-brand px-5 py-2 text-sm font-semibold text-white">Try again</button>}
    </BubbleCard>
  );
}

export function PageHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <header className="mb-5">
      <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{title}</h1>
      {subtitle && <p className="mt-1 text-sm text-ink/70">{subtitle}</p>}
    </header>
  );
}

export const pillButton = 'rounded-full bg-brand px-6 py-3 text-sm font-semibold text-white shadow-bubble transition active:scale-95 disabled:opacity-60';
export const inputClass = 'w-full rounded-2xl border border-ink/10 bg-white px-4 py-3 text-sm outline-none focus:border-brand';
