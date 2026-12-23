import { feeNames, useSaleDetail, type Sale } from '../../entities/accounting';
import { date, margin, money } from '../../shared/format';
import { Table } from '../../shared/ui';

export function SaleDetail({ sale }: { sale: Sale }) {
  const { data: detail, error, refetch } = useSaleDetail(sale);
  if (error) return <p role="alert">{error.message} <button onClick={() => void refetch()}>Повторить</button></p>;
  if (!detail) return <p role="status">Загружаем расшифровку…</p>;

  const expenses = detail.expenses.map(fee => `${feeNames[fee.kind]}: ${money(fee.amount_kopecks)}`);
  return <article className="detail">
    <small>РАСШИФРОВКА / №{sale.id}</small>
    <h3>{sale.product_name} · {sale.marketplace_code}</h3>
    <p>Выручка: {sale.quantity} шт. × {money(sale.unit_price_kopecks)} = <b>{money(detail.revenue_kopecks)}</b></p>
    <h4>Закупочные партии · FIFO</h4>
    <Table
      heads={['Партия', 'Дата прихода', 'Списано, шт.', 'Цена закупки', 'Сумма']}
      rows={detail.allocations.map(lot => [
        `№${lot.lot_id}`, date(lot.effective_on), lot.quantity, money(lot.unit_cost_kopecks), money(lot.subtotal_kopecks),
      ])}
    />
    <h4>Расходы продажи</h4>
    <p>{expenses.join(' · ') || 'Нет расходов'}</p>
    <small>ВЫРУЧКА − СЕБЕСТОИМОСТЬ − РАСХОДЫ</small>
    <p className="equation">
      {money(detail.revenue_kopecks)} − {money(detail.cogs_kopecks)} − {money(detail.expenses_kopecks)} = <strong>{money(detail.profit_kopecks)}</strong>
    </p>
    <p>Маржа: {margin(detail.margin_percent)}</p>
  </article>;
}
