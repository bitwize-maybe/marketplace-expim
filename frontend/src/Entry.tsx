import { useState, type FormEvent } from 'react';
import { api, feeNames, type Catalog, type Filters } from './api';

export type Saved = { id: number; kind: 'sales' | 'receipts'; day: string; product: string; market: string };
function kopecks(value: string) {
  const [whole, fraction = ''] = (value || '0').replace(',', '.').split('.');
  const amount = Number(whole + fraction.padEnd(2, '0'));
  if (!Number.isSafeInteger(amount)) throw new Error('Сумма слишком велика.');
  return amount;
}
function Amount({ name, label, optional }: { name: string; label: string; optional?: boolean }) {
  return <label>{label}, ₽<input name={name} required={!optional} inputMode="decimal" pattern="[0-9]+([.,][0-9]{1,2})?" title="Сумма в рублях, не более двух знаков после запятой" placeholder={optional ? '0' : '0,00'} /></label>;
}
export function Entry({ catalog, filters, saved }: { catalog: Catalog; filters: Filters; saved: (item: Saved) => void }) {
  const [kind, setKind] = useState<Saved['kind']>('receipts');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const sale = kind === 'sales';
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const field = (name: string) => String(data.get(name) ?? '');
    setError(''); setPending(true);
    try {
      const id = Number(field('id'));
      const listing = catalog.listings.find(row => row.id === id);
      const day = field('day');
      const body = { effective_on: day, quantity: Number(field('quantity')), ...(sale ? {
        listing_id: id, unit_price_kopecks: kopecks(field('price')),
        fees: Object.fromEntries(Object.keys(feeNames).map(key => [key, kopecks(field(key))])),
      } : { product_id: id, unit_cost_kopecks: kopecks(field('price')) }) };
      const result = await api<{ id: number }>(`/api/${kind}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      saved({ id: result.id, kind, day, product: String(sale ? listing!.product_id : id), market: sale ? String(listing!.marketplace_id) : '' });
      form.reset();
    } catch (e) { setError((e as Error).message); } finally { setPending(false); }
  }
  return <section id="entry" className="entry"><header><small>04 / ВВОД ДАННЫХ</small><h2>Новая операция</h2></header>
    <div className="switch">{(['receipts', 'sales'] as const).map(k => <button key={k} type="button" aria-pressed={kind === k} disabled={pending} onClick={() => { setKind(k); setError(''); }}>{k === 'sales' ? 'Продажа' : 'Приход'}</button>)}</div>
    <form onSubmit={submit} key={kind}><fieldset disabled={pending}><label>{sale ? 'Предложение площадки' : 'Товар'}<select name="id" required>{sale ? catalog.listings.map(l => <option key={l.id} value={l.id}>{catalog.products.find(p => p.id === l.product_id)?.name} · {l.external_sku}</option>) : catalog.products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
    <label>Дата операции<input type="date" name="day" required defaultValue={filters.to} /></label><label>Количество, шт.<input type="number" name="quantity" step="1" min="1" max="2147483647" defaultValue="1" required /></label>
    <Amount name="price" label={sale ? 'Цена за единицу' : 'Закупочная цена за единицу'} />
    {sale && Object.entries(feeNames).map(([key, label]) => <Amount key={key} name={key} label={label} optional />)}</fieldset>
    <button className="primary" disabled={pending}>{pending ? 'Сохраняем…' : sale ? 'Записать продажу' : 'Записать приход'}</button>{error && <p role="alert">{error}</p>}</form></section>;
}
