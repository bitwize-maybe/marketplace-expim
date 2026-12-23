import { useQuery } from '@tanstack/react-query';
import { api } from '../../shared/api';
import type { Detail, Filters, Receipt, Report, Sale } from './types';

export const accountingKey = ['accounting'] as const;

export function usePeriodReport(filters: Filters, enabled: boolean) {
  return useQuery({
    queryKey: [...accountingKey, 'dashboard', filters],
    enabled,
    queryFn: async ({ signal }) => {
      const params = new URLSearchParams(Object.entries(filters).filter(([, value]) => value));
      const [report, sales, receipts] = await Promise.all([
        api<Report>(`/api/report?${params}`, { signal }),
        api<Sale[]>(`/api/sales?${params}`, { signal }),
        api<Receipt[]>(`/api/receipts?${params}`, { signal }),
      ]);
      return { report, sales, receipts };
    },
  });
}

export function useSaleDetail(sale: Sale) {
  return useQuery({
    queryKey: [...accountingKey, 'sale', sale.detail_url],
    queryFn: ({ signal }) => api<Detail>(sale.detail_url, { signal }),
  });
}
