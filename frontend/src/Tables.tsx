import { useEffect, useState, type ReactNode } from 'react';
import { api, date, feeNames, margin, money, type Detail, type Metrics, type Sale } from './api';

export function Table({ heads, rows }: { heads: string[]; rows: ReactNode[][] }) {
  return <div className="scroll" tabIndex={0} role="region" aria-label={`Таблица: ${heads.join(', ')}`}><table><thead><tr>{heads.map(h => <th key={h} scope="col">{h}</th>)}</tr></thead><tbody>{rows.length ? rows.map((row, i) => <tr key={i}>{row.map((cell, j) => <td key={j}>{cell}</td>)}</tr>) : <tr><td colSpan={heads.length}>Нет записей для выбранных фильтров</td></tr>}</tbody></table></div>;
}
export function Breakdown({ title, rows, choose }: { title: string; rows: { id: number; label: string; m: Metrics }[]; choose: (id: number) => void }) {
  return <><h3>{title}</h3><Table heads={['Группа', 'Прибыль', 'Маржа', 'Выручка', 'Себест.', 'Расходы', ...Object.values(feeNames)]} rows={rows.map(({ id, label, m }) => [
    <a href="#sales" onClick={() => choose(id)}>{label} ↗</a>, <b>{money(m.profit_kopecks)}</b>, margin(m.margin_percent), money(m.revenue_kopecks), money(m.cogs_kopecks), money(m.expenses_kopecks), money(m.commission_kopecks), money(m.logistics_kopecks), money(m.advertising_kopecks),
  ])} /></>;
}
export function SaleDetail({ sale }: { sale: Sale }) {
  const [detail, setDetail] = useState<Detail>();
  const [error, setError] = useState('');
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let active = true;
    api<Detail>(sale.detail_url).then(value => { if (active) setDetail(value); }).catch(e => { if (active) setError(e.message); });
    return () => { active = false; };
  }, [sale.detail_url, attempt]);
  if (error) return <p role="alert">{error} <button onClick={() => { setError(''); retry(attempt + 1); }}>Повторить</button></p>;
  if (!detail) return <p role="status">Загружаем расшифровку…</p>;
  return <article className="detail"><small>РАСШИФРОВКА / №{sale.id}</small><h3>{sale.product_name} · {sale.marketplace_code}</h3><p>Выручка: {sale.quantity} шт. × {money(sale.unit_price_kopecks)} = <b>{money(detail.revenue_kopecks)}</b></p>
    <h4>Закупочные партии · FIFO</h4><Table heads={['Партия', 'Дата прихода', 'Списано, шт.', 'Цена закупки', 'Сумма']} rows={detail.allocations.map(l => [`№${l.lot_id}`, date(l.effective_on), l.quantity, money(l.unit_cost_kopecks), money(l.subtotal_kopecks)])} />
    <h4>Расходы продажи</h4><p>{detail.expenses.length ? detail.expenses.map(f => `${feeNames[f.kind]}: ${money(f.amount_kopecks)}`).join(' · ') : 'Нет расходов'}</p><small>ВЫРУЧКА − СЕБЕСТОИМОСТЬ − РАСХОДЫ</small><p className="equation">{money(detail.revenue_kopecks)} − {money(detail.cogs_kopecks)} − {money(detail.expenses_kopecks)} = <strong>{money(detail.profit_kopecks)}</strong></p><p>Маржа: {margin(detail.margin_percent)}</p></article>;
}
