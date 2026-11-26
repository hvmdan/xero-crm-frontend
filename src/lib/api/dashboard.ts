import { apiGet } from './client';

export interface AnalyticsQuery {
  from?: string;
  to?: string;
  teamId?: string;
  [key: string]: string | number | boolean | undefined;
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

export interface RevenuePoint {
  month: string;
  revenue: number;
  deals: number;
}

export interface AcquisitionPoint {
  month: string;
  customers: number;
  sourced: number;
}

export interface DashboardAnalytics {
  sales: SalesAnalytics;
  leads: LeadAnalytics;
  revenue: RevenuePoint[];
  acquisition: AcquisitionPoint[];
}

export interface PipelineStageStat {
  pipeline: string;
  stage: string;
  position: number;
  deals: number;
  value: number;
  averageProbability: number;
}

export interface LeadListItem {
  id: string;
  firstName: string;
  lastName?: string | null;
  company?: string | null;
  email?: string | null;
  status: string;
  score: number;
  source: string;
  createdAt: string;
}

export interface DealListItem {
  id: string;
  name: string;
  value: number;
  currency: string;
  status: string;
  probability: number;
  updatedAt?: string;
  createdAt: string;
  stage?: { name: string } | null;
  pipeline?: { name: string } | null;
}

export interface ActivityItem {
  id: string;
  type: string;
  subject?: string | null;
  body?: string | null;
  occurredAt: string;
}

export interface TaskItem {
  id: string;
  title: string;
  status: string;
  priority: string;
  dueAt?: string | null;
  createdAt: string;
  assignee?: { firstName: string; lastName: string; email: string } | null;
}

const PAGE_SIZE_ONE = 1;

export const dashboardApi = {
  overview: (query: AnalyticsQuery) =>
    apiGet<DashboardAnalytics>('/analytics/dashboard', query),

  pipelines: (query: AnalyticsQuery) =>
    apiGet<PipelineStageStat[]>('/analytics/pipelines', query),

  customerCount: () =>
    apiGet<unknown>('/customers', { limit: PAGE_SIZE_ONE }),

  recentLeads: () =>
    apiGet<LeadListItem[]>('/leads', {
      limit: 5,
      sortBy: 'createdAt',
      sortOrder: 'desc',
    }),

  recentDeals: () =>
    apiGet<DealListItem[]>('/deals', {
      limit: 5,
      sortBy: 'updatedAt',
      sortOrder: 'desc',
    }),

  recentActivities: () =>
    apiGet<ActivityItem[]>('/activities', { limit: 5, sortOrder: 'desc' }),

  pendingTasks: () =>
    apiGet<TaskItem[]>('/tasks', { status: 'PENDING', limit: PAGE_SIZE_ONE }),

  overdueTasks: () =>
    apiGet<TaskItem[]>('/tasks', { overdue: true, limit: PAGE_SIZE_ONE }),

  upcomingTasks: () =>
    apiGet<TaskItem[]>('/tasks', {
      status: 'PENDING',
      dueBefore: new Date(Date.now() + 7 * 86400000).toISOString(),
      sortBy: 'dueAt',
      sortOrder: 'asc',
      limit: 8,
    }),
};
