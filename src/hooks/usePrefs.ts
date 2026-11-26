import { useEffect, useState } from 'react';

export interface Prefs { emailAlerts: boolean; pushAlerts: boolean; reduceMotion: boolean; largeText: boolean }
const KEY = 'daluyan-prefs';
const defaults: Prefs = { emailAlerts: true, pushAlerts: false, reduceMotion: false, largeText: false };

export function loadPrefs(): Prefs {
  try {
    return { ...defaults, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Prefs>) };
  } catch {
    return defaults;
  }
}

export function applyPrefs(p: Prefs): void {
  document.documentElement.dataset.reduceMotion = String(p.reduceMotion);
  document.documentElement.dataset.largeText = String(p.largeText);
}

export function usePrefs() {
  const [prefs, setPrefs] = useState<Prefs>(loadPrefs);
  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(prefs));
    applyPrefs(prefs);
  }, [prefs]);
  return [prefs, (patch: Partial<Prefs>) => setPrefs((p) => ({ ...p, ...patch }))] as const;
}

export function useReducedMotion(): boolean {
  const [system, setSystem] = useState(() => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false);
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!mq) return;
    const on = () => setSystem(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return system || loadPrefs().reduceMotion;
}
