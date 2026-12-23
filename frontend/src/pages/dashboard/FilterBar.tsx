import type { Filters } from '../../entities/accounting';
import type { Catalog } from '../../entities/catalog';

interface Props {
  filters: Filters;
  catalog?: Catalog;
  change: (key: keyof Filters, value: string) => void;
  reset: () => void;
}

export function FilterBar({ filters, catalog, change, reset }: Props) {
  return <div className="filters">
    <label>Период с<input type="date" value={filters.from} onChange={event => change('from', event.target.value)} /></label>
    <label>По дату<input type="date" value={filters.to} onChange={event => change('to', event.target.value)} /></label>
    <label>
      Товар
      <select value={filters.product_id} onChange={event => change('product_id', event.target.value)}>
        <option value="">Все товары</option>
        {catalog?.products.map(product => <option key={product.id} value={product.id}>{product.name}</option>)}
      </select>
    </label>
    <label>
      Площадка
      <select value={filters.marketplace_id} onChange={event => change('marketplace_id', event.target.value)}>
        <option value="">Все площадки</option>
        {catalog?.marketplaces.map(market => <option key={market.id} value={market.id}>{market.code}</option>)}
      </select>
    </label>
    <button onClick={reset}>Сбросить</button>
  </div>;
}
