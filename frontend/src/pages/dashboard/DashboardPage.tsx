import { useState } from 'react';
import { december, usePeriodReport, type Filters } from '../../entities/accounting';
import { useCatalog } from '../../entities/catalog';
import { Entry, type Saved } from '../../features/record-operation';
import { Journal } from '../../widgets/journal';
import { ReportPanel } from '../../widgets/report';
import { FilterBar } from './FilterBar';
import { SavedNotice } from './SavedNotice';

export function DashboardPage() {
  const [filters, setFilters] = useState(december);
  const [selected, select] = useState<number>();
  const [notice, setNotice] = useState<Saved>();
  const valid = Boolean(filters.from && filters.to && filters.from <= filters.to);
  const catalog = useCatalog();
  const dashboard = usePeriodReport(filters, valid);
  const data = valid ? dashboard.data : undefined;
  const error = catalog.error || dashboard.error;

  function update(next: Filters) {
    setFilters(next);
    select(undefined);
  }
  function change(key: keyof Filters, value: string) {
    update({ ...filters, [key]: value });
  }
  function retry() {
    if (catalog.error) void catalog.refetch();
    if (dashboard.error) void dashboard.refetch();
  }
  function showOperation(item: Saved) {
    update({ from: item.day, to: item.day, product_id: item.product, marketplace_id: item.market });
    if (item.kind === 'sales') select(item.id);
  }

  return <>
    <nav>
      <b><i>Ξ</i> EXPIM</b>
      <span>УПРАВЛЕНЧЕСКИЙ УЧЁТ</span>
      <a href="#entry">＋ Операция</a>
    </nav>
    <main className="mx-auto max-w-[1300px] px-[clamp(16px,5vw,50px)]">
      <header className="mast">
        <small>ФИНАНСЫ &nbsp; / &nbsp; МАРКЕТПЛЕЙСЫ</small>
        <h1>Финансовый отчёт<span>.</span></h1>
        <p>Прибыль по продажам и стоимость остатков на складе</p>
      </header>
      <FilterBar filters={filters} catalog={catalog.data} change={change} reset={() => update(december)} />
      {!valid && <p role="alert">Укажите период: начало не может быть позже окончания.</p>}
      {valid && error && <p role="alert">{error.message} <button onClick={retry}>Повторить</button></p>}
      {valid && !error && !data && <p role="status">Загружаем отчёт…</p>}
      {data && <ReportPanel report={data.report} endDate={filters.to} selectGroup={change} />}
      <Journal data={data} selected={selected} select={select} />
      {catalog.data && <Entry catalog={catalog.data} initialDate={filters.to} onSaved={setNotice} />}
      {notice && <SavedNotice item={notice} filters={filters} show={() => showOperation(notice)} />}
      <footer>EXPIM / Финансовый учёт <span>RUB · FIFO</span></footer>
    </main>
  </>;
}
