import { useMutation, useQueryClient } from '@tanstack/react-query';
import { accountingKey, feeNames, type Fee } from '../../entities/accounting';
import type { Catalog } from '../../entities/catalog';
import { api } from '../../shared/api';
import { kopecks, type Values } from './validation';

export type OperationKind = 'sales' | 'receipts';
export type Saved = { id: number; kind: OperationKind; day: string; product: string; market: string };
export const fees = Object.keys(feeNames) as Fee[];

export function operationOptions(catalog: Catalog, kind: OperationKind) {
  if (kind === 'receipts') return catalog.products.map(product => ({ id: product.id, label: product.name }));
  return catalog.listings.map(listing => {
    const product = catalog.products.find(item => item.id === listing.product_id);
    return { id: listing.id, label: `${product?.name} · ${listing.external_sku}` };
  });
}

async function saveOperation(kind: OperationKind, catalog: Catalog, value: Values): Promise<Saved> {
  const id = Number(value.id);
  const common = { effective_on: value.day, quantity: Number(value.quantity) };
  const post = (body: object) => api<{ id: number }>(`/api/${kind}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...common, ...body }),
  });

  if (kind === 'receipts') {
    const result = await post({ product_id: id, unit_cost_kopecks: kopecks(value.price) });
    return { id: result.id, kind, day: value.day, product: value.id, market: '' };
  }
  const listing = catalog.listings.find(item => item.id === id);
  if (!listing) throw new Error('Выберите предложение площадки.');
  const result = await post({
    listing_id: id,
    unit_price_kopecks: kopecks(value.price),
    fees: Object.fromEntries(fees.map(key => [key, kopecks(value[key])])),
  });
  return { id: result.id, kind, day: value.day, product: String(listing.product_id), market: String(listing.marketplace_id) };
}

export function useSaveOperation(kind: OperationKind, catalog: Catalog, onSaved: (item: Saved) => void) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (value: Values) => saveOperation(kind, catalog, value),
    onSuccess: async item => {
      onSaved(item);
      await client.invalidateQueries({ queryKey: accountingKey });
    },
  });
}
