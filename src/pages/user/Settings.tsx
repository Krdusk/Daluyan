import { useNavigate } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import { useAuth } from '../../auth/AuthContext';
import { usePrefs, type Prefs } from '../../hooks/usePrefs';
import { BubbleCard, PageHeader } from '../../components/ui';

function Toggle({ label, hint, on, onChange }: { label: string; hint: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-4 py-3">
      <div><p className="font-semibold">{label}</p><p className="text-sm text-ink/60">{hint}</p></div>
      <button role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} className={`relative h-7 w-12 shrink-0 rounded-full transition ${on ? 'bg-brand' : 'bg-ink/20'}`}>
        <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${on ? 'left-[22px]' : 'left-0.5'}`} />
      </button>
    </div>
  );
}

export default function Settings() {
  const [prefs, setPrefs] = usePrefs();
  const { signOut } = useAuth();
  const navigate = useNavigate();
  const t = (k: keyof Prefs) => (v: boolean) => setPrefs({ [k]: v });

  return (
    <div className="space-y-5">
      <PageHeader title="Settings" subtitle="Saved on this device." />
      <BubbleCard>
        <h2 className="font-bold">Notifications</h2>
        <Toggle label="Email alerts" hint="Get an email when a new alert is raised." on={prefs.emailAlerts} onChange={t('emailAlerts')} />
        <Toggle label="Push alerts" hint="Show device notifications for high priority alerts." on={prefs.pushAlerts} onChange={t('pushAlerts')} />
      </BubbleCard>
      <BubbleCard>
        <h2 className="font-bold">Accessibility</h2>
        <Toggle label="Reduce motion" hint="Turns off animations, including the 3D house." on={prefs.reduceMotion} onChange={t('reduceMotion')} />
        <Toggle label="Larger text" hint="Increases text size across the app." on={prefs.largeText} onChange={t('largeText')} />
      </BubbleCard>
      <button onClick={() => void signOut().then(() => navigate('/login', { replace: true }))} className="flex items-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-semibold text-red-700 shadow-bubble"><LogOut className="h-4 w-4" aria-hidden />Log out</button>
    </div>
  );
}
