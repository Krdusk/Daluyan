import { lazy, Suspense, useMemo, useRef, useState, type ElementRef } from 'react';
import { Link } from 'react-router-dom';
import type { OrbitControls } from '@react-three/drei';
import { BubbleCard, EvidencePill, LoadingSkeleton } from '../ui';
import { useReducedMotion } from '../../hooks/usePrefs';
import type { AdminMeter } from '../../services/adminApi';

const Scene = lazy(() => import('./GridScene'));
const dot = { verified: 'bg-emerald-500', insufficient_evidence: 'bg-amber-400', integrity_failure: 'bg-red-500' };

function hasWebGL(): boolean {
  try { return !!document.createElement('canvas').getContext('webgl'); } catch { return false; }
}

export default function Grid3D({ meters }: { meters: AdminMeter[] }) {
  const [selected, setSelected] = useState<string | null>(null);
  const [spin, setSpin] = useState(true);
  const controls = useRef<ElementRef<typeof OrbitControls>>(null);
  const reduced = useReducedMotion();
  const webgl = useMemo(hasWebGL, []);
  const mobile = useMemo(() => window.innerWidth < 640, []);
  const homes = meters.slice(0, 8);
  const current = homes.find((m) => m.id === selected);
  const pill = 'rounded-full bg-white px-3 py-1.5 text-xs font-semibold shadow-bubble';

  return (
    <BubbleCard tone="sky">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-bold">Neighborhood network</h2>
        {webgl && <div className="flex gap-2"><button className={pill} onClick={() => setSpin((s) => !s)} aria-pressed={spin}>{spin ? 'Stop orbit' : 'Auto orbit'}</button><button className={pill} onClick={() => controls.current?.reset()}>Reset view</button></div>}
      </div>
      <div className="relative h-72 overflow-hidden rounded-3xl bg-white/70 sm:h-96">
        {webgl ? (
          <Suspense fallback={<LoadingSkeleton className="h-full" />}><Scene meters={homes} selected={selected} onSelect={setSelected} reduced={reduced} mobile={mobile} autoRotate={spin} controls={controls} /></Suspense>
        ) : (
          <ul className="grid h-full grid-cols-2 content-start gap-2 overflow-y-auto p-3 sm:grid-cols-4">
            {homes.map((m) => <li key={m.id}><button onClick={() => setSelected(m.id)} className={`flex w-full items-center gap-2 rounded-2xl bg-white p-3 text-left text-xs font-semibold ${selected === m.id ? 'ring-2 ring-brand' : ''}`}><span className={`h-3 w-3 rounded-full ${dot[m.integrity]}`} />{m.id}</button></li>)}
          </ul>
        )}
      </div>
      {current ? (
        <div aria-live="polite" className="mt-3 rounded-2xl bg-white p-4 text-sm">
          <p className="font-semibold">{current.id} · {current.customer}</p>
          <div className="mt-2 flex items-center gap-3"><EvidencePill value={current.integrity} /><Link className="font-semibold text-brand" to={`/admin/meters?q=${current.id}`}>Open meter records</Link></div>
        </div>
      ) : <p className="mt-3 text-sm text-ink/70">Select a home to see its meter.</p>}
      <p className="mt-2 text-xs text-ink/50">Home colors show the integrity status of the loaded meters. The layout and energy flow are an illustration, not live data.</p>
    </BubbleCard>
  );
}
