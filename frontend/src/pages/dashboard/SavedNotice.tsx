import type { Filters } from '../../entities/accounting';
import type { Saved } from '../../features/record-operation';
import { date } from '../../shared/format';

export function SavedNotice({ item, filters, show }: { item: Saved; filters: Filters; show: () => void }) {
  const outsidePeriod = item.day < filters.from || item.day > filters.to;
  const otherProduct = filters.product_id && filters.product_id !== item.product;
  const otherMarket = item.kind === 'sales' && filters.marketplace_id && filters.marketplace_id !== item.market;

  return <div className="notice" role="status">
    {item.kind === 'sales' ? 'Продажа записана' : 'Приход записан'}: №{item.id} от {date(item.day)}.{' '}
    {(outsidePeriod || otherProduct || otherMarket) && <>
      Операция вне текущих фильтров. <a href="#sales" onClick={show}>Показать операцию</a>
    </>}
  </div>;
}
