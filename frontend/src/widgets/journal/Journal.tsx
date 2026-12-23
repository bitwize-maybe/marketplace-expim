import type { Receipt, Sale } from '../../entities/accounting';
import { date, money } from '../../shared/format';
import { Table } from '../../shared/ui';
import { SaleDetail } from './SaleDetail';

interface Props {
  data?: { receipts: Receipt[]; sales: Sale[] };
  selected?: number;
  select: (id?: number) => void;
}

export function Journal({ data, selected, select }: Props) {
  const sale = data?.sales.find(item => item.id === selected);
  return <section id="sales">
    <small>03 / ЖУРНАЛ</small>
    <h2>Операции за период</h2>
    {data && <>
      <h3>Продажи</h3>
      <Table
        heads={['Продажа', 'Дата', 'Товар', 'Площадка', 'Кол-во, шт.', 'Цена за ед.']}
        rows={data.sales.map(item => [
          <button className="link" aria-expanded={selected === item.id} onClick={() => select(selected === item.id ? undefined : item.id)}>
            №{item.id} · Расчёт
          </button>,
          date(item.effective_on), item.product_name, item.marketplace_code, item.quantity, money(item.unit_price_kopecks),
        ])}
      />
      {sale && <SaleDetail key={sale.id} sale={sale} />}
      <h3 id="receipts">Приходы</h3>
      <Table
        heads={['Партия', 'Дата', 'Товар', 'Кол-во, шт.', 'Цена закупки']}
        rows={data.receipts.map(item => [
          `№${item.id}`, date(item.effective_on), item.product_name, item.quantity, money(item.unit_cost_kopecks),
        ])}
      />
    </>}
  </section>;
}
