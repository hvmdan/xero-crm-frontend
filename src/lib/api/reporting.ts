import { apiGet, apiPost, apiPatch, apiDelete } from './client';
import type { AnalyticsQuery, SalesAnalytics, LeadAnalytics, RevenuePoint, AcquisitionPoint, PipelinePoint, TeamPoint } from '@/lib/analytics';

export const analyticsApi = {
  sales: (query: AnalyticsQuery) => apiGet<SalesAnalytics>('/analytics/sales', query),
  leads: (query: AnalyticsQuery) => apiGet<LeadAnalytics>('/analytics/leads', query),
  pipelines: (query: AnalyticsQuery) => apiGet<PipelinePoint[]>('/analytics/pipelines', query),
  revenue: (query: AnalyticsQuery) => apiGet<RevenuePoint[]>('/analytics/revenue', query),
  teams: (query: AnalyticsQuery) => apiGet<TeamPoint[]>('/analytics/teams', query),
  customers: (query: AnalyticsQuery) => apiGet<AcquisitionPoint[]>('/analytics/customers', query),
};

export const REPORT_TYPES = [
  'SALES_PERFORMANCE',
  'LEAD_CONVERSION',
  'PIPELINE',
  'REVENUE',
  'TEAM_PERFORMANCE',
  'CUSTOMER_ACQUISITION',
  'TASKS',
  'CUSTOM',
] as const;
export type ReportType = (typeof REPORT_TYPES)[number];

export const REPORT_FORMATS = ['CSV', 'XLSX', 'PDF'] as const;
export type ReportFormat = (typeof REPORT_FORMATS)[number];

export const REPORT_STATUSES = ['PENDING', 'PROCESSING', 'COMPLETED', 'FAILED'] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

export interface Report {
  id: string;
  tenantId: string;
  name: string;
  type: ReportType;
  format: ReportFormat;
  status: ReportStatus;
  filters: {
    from?: string;
    to?: string;
    ownerId?: string;
    teamId?: string;
    status?: string;
    entity?: 'deal' | 'lead' | 'customer' | 'task';
  } | null;
  fileKey?: string | null;
  fileUrl?: string | null;
  recordCount?: number | null;
  error?: string | null;
  startedAt?: string | null;
  completedAt?: string | null;
  createdAt: string;
}

export interface ReportPayload {
  name: string;
  type: ReportType;
  format: ReportFormat;
  filters?: Report['filters'];
}

export const reportsApi = {
  list: (query: { page?: number; limit?: number; type?: ReportType; sortOrder?: 'asc' | 'desc' } = {}) =>
    apiGet<Report[]>('/reports', query),
  get: (id: string) => apiGet<Report>(`/reports/${id}`),
  create: (payload: ReportPayload) => apiPost<Report>('/reports', payload),
  update: (id: string, payload: Partial<ReportPayload>) => apiPatch<Report>(`/reports/${id}`, payload),
  remove: (id: string) => apiDelete<{ deleted: true }>(`/reports/${id}`),
};
