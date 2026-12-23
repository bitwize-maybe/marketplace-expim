import { Bar, BarChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { Report } from '../../entities/accounting';
import { money } from '../../shared/format';

export function ProfitChart({ rows }: { rows: Report['by_marketplace'] }) {
  if (!rows.length) return null;
  return <figure className="mx-0 my-6 rounded border border-solid border-(--rule) bg-[#fffef9] p-4">
    <figcaption className="font-bold">Прибыль по площадкам</figcaption>
    <p>Точные суммы приведены в таблице «По площадкам» ниже.</p>
    <div aria-hidden="true" className="min-w-0">
      <ResponsiveContainer width="100%" height={Math.max(120, rows.length * 38 + 40)}>
        <BarChart data={rows} layout="vertical" accessibilityLayer={false} margin={{ left: 0, right: 20, bottom: 0, top: 4 }}>
          <CartesianGrid horizontal={false} stroke="#e3e3d8" />
          <XAxis type="number" tickFormatter={money} minTickGap={20} fontSize={12} />
          <YAxis type="category" dataKey="marketplace_code" width={64} fontSize={12} />
          <Tooltip formatter={value => money(Number(value))} />
          <ReferenceLine x={0} stroke="#52605a" />
          <Bar dataKey="profit_kopecks" name="Прибыль" fill="#14463c" maxBarSize={22} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  </figure>;
}
