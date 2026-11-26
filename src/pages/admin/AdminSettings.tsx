import { useNavigate, useOutletContext } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import { useAuth } from '../../auth/AuthContext';
import { useAdminPrefs } from '../../hooks/useAdminPrefs';
import { usePrefs } from '../../hooks/usePrefs';
import { DEMO_MODE } from '../../services/runtime';
import type { AdminMe } from '../../services/adminApi';
import { BubbleCard, PageHeader } from '../../components/ui';

function Switch({ label, hint, on, onChange }: { label: string; hint: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-4 py-3">
      <div><p className="font-semibold">{label}</p><p className="text-sm text-ink/60">{hint}</p></div>
      <button role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} className={`relative h-7 w-12 shrink-0 rounded-full transition ${on ? 'bg-brand' : 'bg-ink/20'}`}><span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${on ? 'left-[22px]' : 'left-0.5'}`} /></button>
    </div>
  );
}

export default function AdminSettings() {
  const me = useOutletContext<AdminMe>();
  const { signOut } = useAuth();
  const navigate = useNavigate();
  const [auto, setAuto] = useAdminPrefs();
  const [prefs, setPrefs] = usePrefs();
  return (
    <div className="space-y-5">
      <PageHeader title="Settings" subtitle="Preferences are saved on this device." />
      <BubbleCard tone="sky"><p className="text-sm text-ink/70">Signed in as</p><p className="font-bold">{me.name}</p><p className="text-sm">Role confirmed by the server: {me.role}</p></BubbleCard>
      <BubbleCard>
        <Switch label="Refresh dashboard every 30 seconds" hint="Keeps the dashboard figures current while it is open." on={auto} onChange={setAuto} />
        <Switch label="Reduce motion" hint="Turns off animations, including the 3D network." on={prefs.reduceMotion} onChange={(v) => setPrefs({ reduceMotion: v })} />
      </BubbleCard>
      <BubbleCard><h2 className="font-bold">Application</h2><dl className="mt-2 grid gap-1 text-sm"><div className="flex gap-2"><dt className="text-ink/60">Data source</dt><dd>{DEMO_MODE ? 'Demo fixtures' : 'Backend API'}</dd></div><div className="flex gap-2"><dt className="text-ink/60">API base</dt><dd>{(import.meta.env.VITE_API_BASE_URL as string | undefined) || 'Same origin'}/api/v1/admin</dd></div></dl></BubbleCard>
      <button onClick={() => void signOut().then(() => navigate('/admin/login', { replace: true }))} className="flex items-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-semibold text-red-700 shadow-bubble"><LogOut className="h-4 w-4" aria-hidden />Log out</button>
    </div>
  );
}
