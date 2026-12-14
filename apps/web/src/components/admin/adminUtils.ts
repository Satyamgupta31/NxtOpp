import { format } from 'date-fns';

export function formatAdminDate(value?: string | null, pattern = 'dd MMM yyyy'): string {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : format(date, pattern);
}

export type PaginationMeta = {
  page?: number;
  limit?: number;
  total?: number;
  totalPages?: number;
};

