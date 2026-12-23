import { useEffect, useState } from 'react';
import { api, date, december, margin, money, type Catalog, type Filters, type Receipt, type Report, type Sale } from './api';
import { Entry, type Saved } from './Entry';
import { Breakdown, SaleDetail, Table } from './Tables';
import './style.css';

type Data = { report: Report; sales: Sale[]; receipts: Receipt[] };
export function App() {
  const [filters, setFilters] = useState<Filters>(december);
  const [revision, reload] = useState(0);
  const [catalog, setCatalog] = useState<Catalog>();
  const [data, setData] = useState<Data>();
  const [error, setError] = useState('');
  const [selected, select] = useState<number>();
  const [notice, setNotice] = useState<Saved>();
  const invalid = !filters.from || !filters.to || filters.from > filters.to;
  useEffect(() => {
    let active = true;
    setError(''); setData(undefined);
    if (invalid) return;
    const query = '?' + new URLSearchParams(Object.entries(filters).filter(([, value]) => value)).toString();
    Promise.all([api<Catalog>('/api/catalog'), api<Report>('/api/report' + query), api<Sale[]>('/api/sales' + query), api<Receipt[]>('/api/receipts' + query)]).then(([c, report, sales, receipts]) => {
      if (active) { setCatalog(c); setData({ report, sales, receipts }); }
    }).catch(e => { if (active) setError(e.message); });
    return () => { active = false; };
  }, [filters, revision, invalid]);
  const update = (f: Filters) => { setFilters(f); select(undefined); };
  const change = (key: keyof Filters, value: string) => update({ ...filters, [key]: value });
  const report = data?.report;
  const sale = data?.sales.find(s => s.id === selected);
  const outside = notice && (notice.day < filters.from || notice.day > filters.to || (filters.product_id && filters.product_id !== notice.product) || (notice.kind === 'sales' && filters.marketplace_id && filters.marketplace_id !== notice.market));
  return <><nav><b><i>Ξ</i> EXPIM</b><span>УПРАВЛЕНЧЕСКИЙ УЧЁТ</span><a href="#entry">＋ Операция</a></nav><main>
    <header className="mast"><small>ФИНАНСЫ &nbsp; / &nbsp; МАРКЕТПЛЕЙСЫ</small><h1>Финансовый отчёт<span>.</span></h1><p>Прибыль по продажам и стоимость остатков на складе</p></header>
    <div className="filters"><label>Период с<input type="date" value={filters.from} onChange={e => change('from', e.target.value)} /></label><label>По дату<input type="date" value={filters.to} onChange={e => change('to', e.target.value)} /></label><label>Товар<select value={filters.product_id} onChange={e => change('product_id', e.target.value)}><option value="">Все товары</option>{catalog?.products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label><label>Площадка<select value={filters.marketplace_id} onChange={e => change('marketplace_id', e.target.value)}><option value="">Все площадки</option>{catalog?.marketplaces.map(m => <option key={m.id} value={m.id}>{m.code}</option>)}</select></label><button onClick={() => update(december)}>Сбросить</button></div>
    {invalid ? <p role="alert">Укажите период: начало не может быть позже окончания.</p> : error ? <p role="alert">{error} <button onClick={() => reload(r => r + 1)}>Повторить</button></p> : !report && <p role="status">Загружаем отчёт…</p>}
    {report && <><div className="hero"><div><small>01 / ФИНАНСОВЫЙ РЕЗУЛЬТАТ</small><h2>Прибыль</h2><strong>{money(report.totals.profit_kopecks)}</strong></div><div className="margin"><small>МАРЖА</small><strong>{margin(report.totals.margin_percent)}</strong><span>от выручки</span></div></div>
    <div className="stats">{[['Выручка', report.totals.revenue_kopecks], ['Себестоимость', report.totals.cogs_kopecks], ['Расходы площадок', report.totals.expenses_kopecks], ['В запасах на ' + date(filters.to), report.inventory_value_kopecks]].map(([label, amount]) => <div key={label}><span>{label}</span><b>{money(Number(amount))}</b></div>)}</div>
    <section><small>02 / АНАЛИТИКА</small><h2>Из чего сложилась прибыль</h2><p>Выберите товар или площадку, чтобы перейти к продажам группы.</p>
    <Breakdown title="По товарам" rows={report.by_product.map(m => ({ id: m.product_id, label: m.product_name, m }))} choose={id => change('product_id', String(id))} />
    <Breakdown title="По площадкам" rows={report.by_marketplace.map(m => ({ id: m.marketplace_id, label: m.marketplace_code, m }))} choose={id => change('marketplace_id', String(id))} />
    <h3>Остатки на {date(filters.to)}</h3><p>Общий склад всех площадок · {report.inventory_quantity} шт. на {money(report.inventory_value_kopecks)}</p>
    <Table heads={['Товар', 'Остаток, шт.', 'Стоимость запаса']} rows={report.inventory.map(i => [i.product_name, i.quantity, money(i.value_kopecks)])} /></section></>}
    <section id="sales"><small>03 / ЖУРНАЛ</small><h2>Операции за период</h2>{data && <><h3>Продажи</h3><Table heads={['Продажа', 'Дата', 'Товар', 'Площадка', 'Кол-во, шт.', 'Цена за ед.']} rows={data.sales.map(s => [<button className="link" aria-expanded={selected === s.id} onClick={() => select(selected === s.id ? undefined : s.id)}>№{s.id} · Расчёт</button>, date(s.effective_on), s.product_name, s.marketplace_code, s.quantity, money(s.unit_price_kopecks)])} />{sale && <SaleDetail key={sale.id} sale={sale} />}
    <h3 id="receipts">Приходы</h3><Table heads={['Партия', 'Дата', 'Товар', 'Кол-во, шт.', 'Цена закупки']} rows={data.receipts.map(r => [`№${r.id}`, date(r.effective_on), r.product_name, r.quantity, money(r.unit_cost_kopecks)])} /></>}</section>
    {catalog && <Entry catalog={catalog} filters={filters} saved={item => { setNotice(item); reload(r => r + 1); }} />}
    {notice && <div className="notice" role="status">{notice.kind === 'sales' ? 'Продажа записана' : 'Приход записан'}: №{notice.id} от {date(notice.day)}. {outside && <>Операция вне текущих фильтров. <a href="#sales" onClick={() => { update({ from: notice.day, to: notice.day, product_id: notice.product, marketplace_id: notice.market }); if (notice.kind === 'sales') select(notice.id); }}>Показать операцию</a></>}</div>}
    <footer>EXPIM / Финансовый учёт <span>RUB · FIFO</span></footer></main></>;
}
