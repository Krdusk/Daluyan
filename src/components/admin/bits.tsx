import { StatusPill } from '../ui';
import { inputClass } from '../ui';
import type { EvidenceItem } from '../../services/adminApi';

const sig = { valid: ['good', 'Signature valid'], invalid: ['bad', 'Signature invalid'], missing: ['warn', 'Signature missing'] } as const;
const sev = { high: 'bad', medium: 'warn', low: 'info' } as const;

export const SigPill = ({ value }: { value: EvidenceItem['signature'] }) => <StatusPill tone={sig[value][0]}>{sig[value][1]}</StatusPill>;
export const SeverityPill = ({ value }: { value: 'low' | 'medium' | 'high' }) => <StatusPill tone={sev[value]}>{value}</StatusPill>;

export function FilterSelect({ label, value, options, onChange }: { label: string; value: string; options: string[]; onChange: (v: string) => void }) {
  return (
    <label className="text-sm font-semibold">{label}
      <select className={`${inputClass} mt-1 capitalize`} value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">All</option>
        {options.map((o) => <option key={o} value={o}>{o.replace(/_/g, ' ')}</option>)}
      </select>
    </label>
  );
}

export function saveBlob(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}
