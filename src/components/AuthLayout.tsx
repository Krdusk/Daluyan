import type { ReactNode } from 'react';
import { Brand } from './Navigation';
import { BubbleCard } from './ui';
import { DEMO_MODE } from '../services/runtime';

export function AuthLayout({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <div className="grid min-h-screen place-items-center bg-gradient-to-b from-peach via-cloud to-sky p-5">
      <div className="w-full max-w-md">
        <div className="mb-6 flex justify-center"><Brand /></div>
        <BubbleCard className="p-7">
          <h1 className="text-2xl font-extrabold">{title}</h1>
          <p className="mb-5 mt-1 text-sm text-ink/70">{subtitle}</p>
          {DEMO_MODE && <p role="note" className="mb-4 rounded-2xl bg-peach p-3 text-xs">Demo mode is on. Any email and password opens a sample account with sample data.</p>}
          {children}
        </BubbleCard>
      </div>
    </div>
  );
}

export function Field({ label, error, ...props }: { label: string; error?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block text-sm font-semibold">
      {label}
      <input {...props} aria-invalid={!!error} className="mt-1 w-full rounded-2xl border border-ink/10 bg-white px-4 py-3 text-sm font-normal outline-none focus:border-brand" />
      {error && <span role="alert" className="mt-1 block text-xs font-normal text-red-700">{error}</span>}
    </label>
  );
}
