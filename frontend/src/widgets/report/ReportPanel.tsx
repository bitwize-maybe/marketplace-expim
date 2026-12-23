import { feeNames, type Metrics, type Report } from '../../entities/accounting';
import { date, margin, money } from '../../shared/format';
import { Table } from '../../shared/ui';
import { ProfitChart } from './ProfitChart';

interface Props {
  report: Report;
  endDate: string;
  selectGroup: (group: 'product_id' | 'marketplace_id', id: string) => void;
}

function Summary({ report, endDate }: Pick<Props, 'report' | 'endDate'>) {
  const { totals } = report;
  const stats = [
    ['Выручка', totals.revenue_kopecks],
    ['Себестоимость', totals.cogs_kopecks],
    ['Расходы площадок', totals.expenses_kopecks],
    [`В запасах на ${date(endDate)}`, report.inventory_value_kopecks],
  ] as const;

  return <>
    <div className="hero">
      <div>
        <small>01 / ФИНАНСОВЫЙ РЕЗУЛЬТАТ</small>
        <h2>Прибыль</h2>
        <strong>{money(totals.profit_kopecks)}</strong>
      </div>
      <div className="margin">
        <small>МАРЖА</small>
        <strong>{margin(totals.margin_percent)}</strong>
        <span>от выручки</span>
      </div>
    </div>
    <div className="stats">
      {stats.map(([label, amount]) => (
        <div key={label}><span>{label}</span><b>{money(amount)}</b></div>
      ))}
    </div>
  </>;
}

interface Group {
  id: number;
  label: string;
  metrics: Metrics;
}

function Breakdown({ title, groups, choose }: { title: string; groups: Group[]; choose: (id: string) => void }) {
  const rows = groups.map(({ id, label, metrics }) => [
    <a href="#sales" onClick={() => choose(String(id))}>{label} ↗</a>,
    <b>{money(metrics.profit_kopecks)}</b>,
    margin(metrics.margin_percent),
    money(metrics.revenue_kopecks),
    money(metrics.cogs_kopecks),
    money(metrics.expenses_kopecks),
    money(metrics.commission_kopecks),
    money(metrics.logistics_kopecks),
    money(metrics.advertising_kopecks),
  ]);
  return <>
    <h3>{title}</h3>
    <Table heads={['Группа', 'Прибыль', 'Маржа', 'Выручка', 'Себест.', 'Расходы', ...Object.values(feeNames)]} rows={rows} />
  </>;
}

export function ReportPanel({ report, endDate, selectGroup }: Props) {
  const products = report.by_product.map(metrics => ({ id: metrics.product_id, label: metrics.product_name, metrics }));
  const markets = report.by_marketplace.map(metrics => ({ id: metrics.marketplace_id, label: metrics.marketplace_code, metrics }));
  return <>
    <Summary report={report} endDate={endDate} />
    <section>
      <small>02 / АНАЛИТИКА</small>
      <h2>Из чего сложилась прибыль</h2>
      <p>Выберите товар или площадку, чтобы перейти к продажам группы.</p>
      <Breakdown title="По товарам" groups={products} choose={id => selectGroup('product_id', id)} />
      <ProfitChart rows={report.by_marketplace} />
      <Breakdown title="По площадкам" groups={markets} choose={id => selectGroup('marketplace_id', id)} />
      <h3>Остатки на {date(endDate)}</h3>
      <p>Общий склад всех площадок · {report.inventory_quantity} шт. на {money(report.inventory_value_kopecks)}</p>
      <Table
        heads={['Товар', 'Остаток, шт.', 'Стоимость запаса']}
        rows={report.inventory.map(item => [item.product_name, item.quantity, money(item.value_kopecks)])}
      />
    </section>
  </>;
}
