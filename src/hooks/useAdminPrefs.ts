import { useState } from 'react';

const KEY = 'daluyan-admin-prefs';

export function useAdminPrefs() {
  const [autoRefresh, set] = useState(() => localStorage.getItem(KEY) === 'auto');
  return [autoRefresh, (v: boolean) => { localStorage.setItem(KEY, v ? 'auto' : 'off'); set(v); }] as const;
}
