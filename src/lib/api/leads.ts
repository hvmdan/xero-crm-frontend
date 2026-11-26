import { apiGet, apiPatch, apiPost, apiDelete } from './client';

export const LEAD_STATUSES = [
  'NEW',
  'CONTACTED',
  'QUALIFIED',
  'PROPOSAL',
  'NEGOTIATION',
  'WON',
  'LOST',
  'DISQUALIFIED',
] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];

export const LEAD_SOURCES = [
  'WEBSITE',
  'REFERRAL',
  'ORGANIC_SEARCH',
  'PAID_ADS',
  'EMAIL',
  'PHONE',
  'SOCIAL_MEDIA',
  'EVENT',
  'PARTNER',
  'OTHER',
] as const;
export type LeadSource = (typeof LEAD_SOURCES)[number];

export interface LeadScore {
  id: string;
  score: number;
  reasons: string[] | null;
  modelVersion: string;
  createdById?: string | null;
  createdAt: string;
}

export interface Lead {
  id: string;
  tenantId: string;
  firstName: string;
  lastName?: string | null;
  email?: string | null;
  phone?: string | null;
  company?: string | null;
  jobTitle?: string | null;
  source: LeadSource;
  status: LeadStatus;
  score: number;
  qualifiedAt?: string | null;
  disqualifiedReason?: string | null;
  convertedAt?: string | null;
  convertedCustomerId?: string | null;
  convertedDealId?: string | null;
  ownerId?: string | null;
  teamId?: string | null;
  customerId?: string | null;
  createdAt: string;
  updatedAt: string;
  owner?: { id: string; firstName: string; lastName: string; email: string } | null;
  team?: { id: string; name: string } | null;
  customer?: { id: string; companyName?: string | null; firstName: string; lastName?: string | null } | null;
  tags: Array<{ id: string; name: string; color?: string | null }>;
  _count?: { activities: number; notes: number; deals: number };
  scores?: LeadScore[];
}

export interface LeadListQuery {
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  search?: string;
  status?: LeadStatus;
  source?: LeadSource;
  ownerId?: string;
  teamId?: string;
  minScore?: number;
  tagId?: string;
  from?: string;
  to?: string;
  [key: string]: string | number | boolean | undefined;
}

export interface LeadPayload {
  firstName: string;
  lastName?: string;
  email?: string;
  phone?: string;
  company?: string;
  jobTitle?: string;
  source?: LeadSource;
  status?: LeadStatus;
  ownerId?: string;
  teamId?: string;
  customerId?: string;
  tagIds?: string[];
}

export interface ConvertPayload {
  createDeal?: boolean;
  pipelineId?: string;
  stageId?: string;
  dealValue?: number;
  currency?: string;
}

export interface ConvertResult {
  leadId: string;
  customerId: string;
  dealId: string | null;
}

export const leadsApi = {
  list: (query: LeadListQuery) => apiGet<Lead[]>('/leads', query),
  get: (id: string) => apiGet<Lead>(`/leads/${id}`),
  scores: (id: string) => apiGet<LeadScore[]>(`/leads/${id}/scores`),
  create: (payload: LeadPayload) => apiPost<Lead>('/leads', payload),
  update: (id: string, payload: Partial<LeadPayload>) => apiPatch<Lead>(`/leads/${id}`, payload),
  assign: (id: string, ownerId?: string, teamId?: string) =>
    apiPatch<Lead>(`/leads/${id}/assign`, { ownerId, teamId }),
  qualify: (id: string) => apiPost<Lead>(`/leads/${id}/qualify`),
  disqualify: (id: string, reason: string) =>
    apiPost<Lead>(`/leads/${id}/disqualify`, { reason }),
  rescore: (id: string) =>
    apiPost<{ score: number; reasons: string[] }>(`/leads/${id}/rescore`),
  convert: (id: string, payload: ConvertPayload) =>
    apiPost<ConvertResult>(`/leads/${id}/convert`, payload),
  remove: (id: string) => apiDelete<{ deleted: true }>(`/leads/${id}`),
};
