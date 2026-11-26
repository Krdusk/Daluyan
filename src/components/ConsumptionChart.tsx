import { Area, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { Reading } from '../types';

export function ConsumptionChart({ readings, height = 260 }: { readings: Reading[]; height?: number }) {
  return (
    <div role="img" aria-label="Chart of recorded and expected daily kilowatt-hours" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={readings} margin={{ left: -16, right: 8, top: 8 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#23262D14" vertical={false} />
          <XAxis dataKey="date" tickFormatter={(d: string) => d.slice(5)} tick={{ fontSize: 11 }} minTickGap={24} />
          <YAxis tick={{ fontSize: 11 }} unit=" kWh" width={64} />
          <Tooltip contentStyle={{ borderRadius: 16, border: 'none' }} />
          <Area type="monotone" dataKey="kwh" name="Recorded" stroke="#FF700B" fill="#FFEAD9" strokeWidth={2} />
          <Line type="monotone" dataKey="expectedKwh" name="Expected" stroke="#4C7DFF" strokeDasharray="5 4" dot={false} strokeWidth={2} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
