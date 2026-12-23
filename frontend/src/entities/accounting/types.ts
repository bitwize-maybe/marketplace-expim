export type Filters = { from: string; to: string; product_id: string; marketplace_id: string };
export const december: Filters = { from: '2025-12-01', to: '2025-12-31', product_id: '', marketplace_id: '' };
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
