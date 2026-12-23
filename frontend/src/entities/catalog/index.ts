import { useQuery } from '@tanstack/react-query';
import { api } from '../../shared/api';

export type Catalog = {
  products: { id: number; name: string; sku: string }[];
  marketplaces: { id: number; code: string }[];
  listings: { id: number; product_id: number; marketplace_id: number; external_sku: string }[];
};

export function useCatalog() {
  return useQuery({
    queryKey: ['catalog'],
    queryFn: ({ signal }) => api<Catalog>('/api/catalog', { signal }),
  });
}
