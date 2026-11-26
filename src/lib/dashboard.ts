import type { AnalyticsQuery } from '@/lib/api/dashboard';

export type RangeKey = 'today' | '7d' | '30d' | 'all' | 'custom';

export interface CustomRange {
  from: string;
  to: string;
}

export const RANGE_LABELS: Record<RangeKey, string> = {
  today: 'Today',
  '7d': 'Last 7 days',
  '30d': 'Last 30 days',
  all: 'All time',
  custom: 'Custom range',
};

export function resolveRange(key: RangeKey, custom: CustomRange): AnalyticsQuery {
  if (key === 'custom') {
    if (!custom.from || !custom.to) return {};
    const from = new Date(`${custom.from}T00:00:00`);
    const to = new Date(`${custom.to}T23:59:59.999`);
    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) return {};
    return { from: from.toISOString(), to: to.toISOString() };
  }
  if (key === 'all') return {};

  const now = new Date();
  const from = new Date(now);
  if (key === 'today') {
    from.setHours(0, 0, 0, 0);
  } else {
    from.setDate(now.getDate() - (key === '7d' ? 7 : 30));
  }
  return { from: from.toISOString(), to: now.toISOString() };
}

export function formatCurrency(value: number, currency = 'USD'): string {
  return new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatCompact(value: number): string {
  return new Intl.NumberFormat(undefined, { notation: 'compact', maximumFractionDigits: 1 }).format(value);
}

export function formatPercent(value: number): string {
  return `${Math.round(value * 100)}%`;
}

export function formatSource(source: string): string {
  return source
    .toLowerCase()
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}
