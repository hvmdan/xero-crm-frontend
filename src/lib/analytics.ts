export const ANALYTICS_RANGES = [
  'today',
  '7d',
  '30d',
  '90d',
  'thisMonth',
  'previousMonth',
  'all',
  'custom',
] as const;
export type AnalyticsRange = (typeof ANALYTICS_RANGES)[number];

export const RANGE_LABELS: Record<AnalyticsRange, string> = {
  today: 'Today',
  '7d': 'Last 7 days',
  '30d': 'Last 30 days',
  '90d': 'Last 90 days',
  thisMonth: 'This month',
  previousMonth: 'Previous month',
  all: 'All time',
  custom: 'Custom',
};

export interface AnalyticsQuery {
  from?: string;
  to?: string;
  teamId?: string;
  [key: string]: string | number | boolean | undefined;
}

export interface CustomRange {
  from: string;
  to: string;
}

export function resolveAnalyticsRange(range: AnalyticsRange, custom: CustomRange): AnalyticsQuery {
  const now = new Date();
  if (range === 'custom') {
    if (!custom.from || !custom.to) return {};
    const from = new Date(`${custom.from}T00:00:00`);
    const to = new Date(`${custom.to}T23:59:59.999`);
    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) return {};
    return { from: from.toISOString(), to: to.toISOString() };
  }
  if (range === 'all') return {};

  const from = new Date(now);
  if (range === 'today') from.setHours(0, 0, 0, 0);
  else if (range === '7d' || range === '30d' || range === '90d') {
    from.setDate(now.getDate() - Number(range.replace('d', '')));
  } else if (range === 'thisMonth') {
    from.setDate(1);
    from.setHours(0, 0, 0, 0);
  } else {
    from.setMonth(now.getMonth() - 1, 1);
    from.setHours(0, 0, 0, 0);
    const end = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);
    return { from: from.toISOString(), to: end.toISOString() };
  }
  return { from: from.toISOString(), to: now.toISOString() };
}

export interface SalesAnalytics {
  revenue: number;
  wonDeals: number;
  lostDeals: number;
  openDeals: number;
  averageDealValue: number;
  winRate: number;
}
export interface LeadSourceStat {
  source: string;
  total: number;
  converted: number;
  rate: number;
}
export interface LeadAnalytics {
  totalLeads: number;
  converted: number;
  qualified: number;
  disqualified: number;
  averageScore: number;
  conversionRate: number;
  bySource: LeadSourceStat[];
}
export interface RevenuePoint { month: string; revenue: number; deals: number }
export interface AcquisitionPoint { month: string; customers: number; sourced: number }
export interface PipelinePoint {
  pipeline: string;
  stage: string;
  position: number;
  deals: number;
  value: number;
  averageProbability: number;
}
export interface TeamPoint { owner: string; deals: number; won: number; revenue: number }
