import { useState } from 'react';
import { useForm } from '@tanstack/react-form';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { api, feeNames, type Catalog, type Fee, type Filters } from './api';

export type Saved = { id: number; kind: 'sales' | 'receipts'; day: string; product: string; market: string };
type Props = { catalog: Catalog; filters: Filters; saved: (item: Saved) => void };
const fees = Object.keys(feeNames) as Fee[];

function kopecks(value: string) {
  const [whole, fraction = ''] = (value || '0').replace(',', '.').split('.');
  return Number(whole + fraction.padEnd(2, '0'));
}
const amount = z.string().regex(/^\d+([.,]\d{1,2})?$/, 'Введите сумму в рублях с точностью до копейки.')
  .refine(value => Number.isSafeInteger(kopecks(value)), 'Сумма слишком велика.');
const fee = z.union([z.literal(''), amount]);
const schema = z.object({
  id: z.string().regex(/^[1-9]\d*$/, 'Выберите товар или предложение площадки.'),
  day: z.iso.date('Укажите дату операции.'),
  quantity: z.string().regex(/^\d+$/, 'Введите целое количество.').refine(v => Number(v) >= 1 && Number(v) <= 2147483647, 'Количество должно быть от 1 до 2147483647.'),
  price: amount, commission: fee, logistics: fee, advertising: fee,
});
type Values = z.infer<typeof schema>;

export function Entry(props: Props) {
  const [kind, setKind] = useState<Saved['kind']>('receipts');
  return <section id="entry" className="entry"><header><small>04 / ВВОД ДАННЫХ</small><h2>Новая операция</h2></header>
    <OperationForm key={kind} {...props} kind={kind} setKind={setKind} />
  </section>;
}

function OperationForm({ catalog, filters, saved, kind, setKind }: Props & { kind: Saved['kind']; setKind: (kind: Saved['kind']) => void }) {
  const client = useQueryClient();
  const sale = kind === 'sales';
  const options = sale ? catalog.listings.map(l => ({ id: l.id, label: `${catalog.products.find(p => p.id === l.product_id)?.name} · ${l.external_sku}` }))
    : catalog.products.map(p => ({ id: p.id, label: p.name }));
  const mutation = useMutation({
    mutationFn: async (value: Values): Promise<Saved> => {
      const id = Number(value.id);
      const listing = catalog.listings.find(l => l.id === id);
      if (sale && !listing) throw new Error('Выберите предложение площадки.');
      const body = { effective_on: value.day, quantity: Number(value.quantity), ...(sale ? {
        listing_id: id, unit_price_kopecks: kopecks(value.price),
        fees: Object.fromEntries(fees.map(key => [key, kopecks(value[key])])),
      } : { product_id: id, unit_cost_kopecks: kopecks(value.price) }) };
      const result = await api<{ id: number }>(`/api/${kind}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      return { id: result.id, kind, day: value.day, product: String(sale ? listing!.product_id : id), market: sale ? String(listing!.marketplace_id) : '' };
    },
    onSuccess: async item => {
      saved(item);
      await client.invalidateQueries({ queryKey: ['accounting'] });
    },
  });
  const form = useForm({
    defaultValues: { id: String(options[0]?.id ?? ''), day: filters.to, quantity: '1', price: '', commission: '', logistics: '', advertising: '' },
    validators: { onSubmit: schema },
    onSubmit: async ({ value, formApi }) => {
      try { await mutation.mutateAsync(value); } catch { return; }
      formApi.reset();
    },
  });
  const amountFields: ('price' | Fee)[] = sale ? ['price', ...fees] : ['price'];
  return <><div className="switch">{(['receipts', 'sales'] as const).map(k => <button key={k} type="button" aria-pressed={kind === k} disabled={mutation.isPending} onClick={() => setKind(k)}>{k === 'sales' ? 'Продажа' : 'Приход'}</button>)}</div>
    <form onSubmit={e => { e.preventDefault(); if (!mutation.isPending) void form.handleSubmit(); }}>
      <fieldset disabled={mutation.isPending}>
        <form.Field name="id">{f => <label>{sale ? 'Предложение площадки' : 'Товар'}<select name={f.name} value={f.state.value} onChange={e => f.handleChange(e.target.value)} required>{options.map(o => <option key={o.id} value={o.id}>{o.label}</option>)}</select></label>}</form.Field>
        <form.Field name="day">{f => <label>Дата операции<input name={f.name} type="date" value={f.state.value} onChange={e => f.handleChange(e.target.value)} required />{f.state.meta.errors.map(e => e?.message).join(' ')}</label>}</form.Field>
        <form.Field name="quantity">{f => <label>Количество, шт.<input name={f.name} type="number" step="1" min="1" max="2147483647" value={f.state.value} onChange={e => f.handleChange(e.target.value)} required />{f.state.meta.errors.map(e => e?.message).join(' ')}</label>}</form.Field>
        {amountFields.map(name => <form.Field key={name} name={name}>{f => <label>{name === 'price' ? sale ? 'Цена за единицу' : 'Закупочная цена за единицу' : feeNames[name]}, ₽
          <input name={name} inputMode="decimal" required={name === 'price'} placeholder={name === 'price' ? '0,00' : '0'} value={f.state.value} onChange={e => f.handleChange(e.target.value)} />
          {f.state.meta.errors.length > 0 && <span role="alert">{f.state.meta.errors.map(e => e?.message).join(' ')}</span>}</label>}</form.Field>)}
      </fieldset>
      <button className="primary" disabled={mutation.isPending}>{mutation.isPending ? 'Сохраняем…' : sale ? 'Записать продажу' : 'Записать приход'}</button>
      {mutation.error && <p role="alert">{mutation.error.message}</p>}
    </form></>;
}
