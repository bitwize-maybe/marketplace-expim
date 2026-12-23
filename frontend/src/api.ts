export type Filters = { from: string; to: string; product_id: string; marketplace_id: string };
export const december: Filters = { from: '2025-12-01', to: '2025-12-31', product_id: '', marketplace_id: '' };
export type Catalog = {
  products: { id: number; name: string; sku: string }[];
  marketplaces: { id: number; code: string }[];
  listings: { id: number; product_id: number; marketplace_id: number; external_sku: string }[];
};
export const feeNames = { commission: 'Комиссия', logistics: 'Логистика', advertising: 'Реклама' };
export type Fee = keyof typeof feeNames;
export type Metrics = Record<`${Fee | 'revenue' | 'profit' | 'cogs' | 'expenses'}_kopecks`, number> & { margin_percent: number | string | null };
export type Report = {
  totals: Metrics;
  by_product: (Metrics & { product_id: number; product_name: string })[];
  by_marketplace: (Metrics & { marketplace_id: number; marketplace_code: string })[];
  inventory: { product_id: number; product_name: string; quantity: number; value_kopecks: number }[];
  inventory_quantity: number; inventory_value_kopecks: number;
};
type Operation = { id: number; effective_on: string; product_id: number; product_name: string; quantity: number };
export type Receipt = Operation & { unit_cost_kopecks: number };
export type Sale = Operation & { marketplace_code: string; unit_price_kopecks: number; detail_url: string };
export type Detail = Sale & Metrics & {
  allocations: { lot_id: number; effective_on: string; quantity: number; unit_cost_kopecks: number; subtotal_kopecks: number }[];
  expenses: { kind: Fee; amount_kopecks: number }[];
};
const rub = new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', minimumFractionDigits: 0, maximumFractionDigits: 2 });
export const money = (kopecks: number) => rub.format(kopecks / 100);
export const margin = (percent: Metrics['margin_percent']) => percent == null ? '—' : `${Number(percent).toLocaleString('ru-RU')} %`;
export const date = (iso: string) => iso.split('-').reverse().join('.');
export async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init).catch(() => { throw new Error('Нет связи с сервером. Проверьте подключение.'); });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    const shortage = typeof body.detail === 'string' && body.detail.match(/^Product (\d+) is short (\d+) unit\(s\) on ([\d-]+)\./);
    if (shortage) throw new Error(`Недостаточно товара №${shortage[1]} на ${date(shortage[3])}: не хватает ${shortage[2]} шт. Операция не сохранена.`);
    if (response.status === 422) throw new Error('Проверьте даты, количество и суммы. Значения не прошли проверку.');
    if (response.status === 404) throw new Error('Запись не найдена. Обновите страницу.');
    throw new Error(`Сервер не смог обработать запрос (${response.status}).`);
  }
  return response.json();
}
