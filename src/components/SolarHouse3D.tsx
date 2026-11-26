import { lazy, Suspense, useMemo, useState } from 'react';
import type { HousePart } from './SolarHouseScene';
import { BubbleCard, LoadingSkeleton } from './ui';
import { useReducedMotion } from '../hooks/usePrefs';

const Scene = lazy(() => import('./SolarHouseScene'));

const info: Record<HousePart, { label: string; text: string }> = {
  house: { label: 'House', text: 'A miniature home that stands in for your household electricity use.' },
  solar: { label: 'Solar panels', text: 'Rooftop panels turn sunlight into electricity. Your registered capacity is shown on the Solar page.' },
  sun: { label: 'Sun', text: 'Sunlight drives solar generation, so output varies by weather and time of day.' },
  meter: { label: 'Utility meter', text: 'The meter records the electricity that flows between the grid and your home.' },
  flow: { label: 'Electricity flow', text: 'The moving dots show how electricity travels from panels to the meter and into the home.' },
};

function hasWebGL(): boolean {
  try {
    return !!document.createElement('canvas').getContext('webgl');
  } catch {
    return false;
  }
}

function StaticHouse() {
  return (
    <svg viewBox="0 0 200 140" role="img" aria-label="Illustration of a house with rooftop solar panels" className="h-full w-full">
      <circle cx="30" cy="28" r="14" fill="#FFB703" />
      <path d="M40 70 100 24l60 46z" fill="#FF700B" />
      <rect x="50" y="70" width="100" height="56" fill="#FFEAD9" />
      <rect x="78" y="46" width="22" height="12" rx="2" fill="#2F5BEA" transform="rotate(-8 89 52)" />
      <rect x="104" y="46" width="22" height="12" rx="2" fill="#2F5BEA" transform="rotate(-8 115 52)" />
      <rect x="160" y="84" width="8" height="22" rx="2" fill="#E9F1FF" />
    </svg>
  );
}

export default function SolarHouse3D() {
  const [selected, setSelected] = useState<HousePart | null>(null);
  const reduced = useReducedMotion();
  const webgl = useMemo(hasWebGL, []);
  const current = info[selected ?? 'house'];
  return (
    <BubbleCard tone="sky">
      <div className="h-64 overflow-hidden rounded-3xl bg-white/60 sm:h-80">
        {webgl ? <Suspense fallback={<LoadingSkeleton className="h-full" />}><Scene reduced={reduced} selected={selected} onSelect={setSelected} /></Suspense> : <StaticHouse />}
      </div>
      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="House parts">
        {(Object.keys(info) as HousePart[]).map((k) => (
          <button key={k} onClick={() => setSelected(k)} aria-pressed={selected === k} className={`rounded-full px-3 py-1.5 text-xs font-semibold ${selected === k ? 'bg-brand text-white' : 'bg-white text-ink/70'}`}>{info[k].label}</button>
        ))}
      </div>
      <div aria-live="polite" className="mt-3 rounded-2xl bg-white p-4 text-sm">
        <p className="font-semibold">{current.label}</p>
        <p className="mt-1 text-ink/70">{current.text}</p>
        <p className="mt-2 text-xs text-ink/50">Educational illustration. It does not show real meter data.</p>
      </div>
    </BubbleCard>
  );
}
