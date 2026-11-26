import { apiGet, apiPost, apiPatch, apiDelete } from './client';

export interface Stage {
  id: string;
  tenantId: string;
  pipelineId: string;
  name: string;
  position: number;
  probability: number;
  color?: string | null;
  isClosed: boolean;
  isWon: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface Pipeline {
  id: string;
  tenantId: string;
  name: string;
  description?: string | null;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
  stages: Stage[];
  _count?: { deals: number };
}

export interface PipelinePayload {
  name: string;
  description?: string;
  isDefault?: boolean;
}

export interface StagePayload {
  name: string;
  probability?: number;
  color?: string;
  isClosed?: boolean;
  isWon?: boolean;
  position?: number;
}

export const pipelinesApi = {
  list: (query: { page?: number; limit?: number; search?: string; sortOrder?: 'asc' | 'desc' } = {}) =>
    apiGet<Pipeline[]>('/pipelines', query),
  get: (id: string) => apiGet<Pipeline>(`/pipelines/${id}`),
  create: (payload: PipelinePayload) => apiPost<Pipeline>('/pipelines', payload),
  update: (id: string, payload: Partial<PipelinePayload>) => apiPatch<Pipeline>(`/pipelines/${id}`, payload),
  setDefault: (id: string) => apiPost<{ isDefault: true }>(`/pipelines/${id}/set-default`),
  remove: (id: string) => apiDelete<{ deleted: true; name: string }>(`/pipelines/${id}`),
  createStage: (pipelineId: string, payload: StagePayload) =>
    apiPost<Stage>(`/pipelines/${pipelineId}/stages`, payload),
  updateStage: (pipelineId: string, stageId: string, payload: Partial<StagePayload>) =>
    apiPatch<Stage>(`/pipelines/${pipelineId}/stages/${stageId}`, payload),
  removeStage: (pipelineId: string, stageId: string) =>
    apiDelete<{ deleted: true }>(`/pipelines/${pipelineId}/stages/${stageId}`),
  reorderStages: (pipelineId: string, stageIds: string[]) =>
    apiPost<Pipeline>(`/pipelines/${pipelineId}/stages/reorder`, { stageIds }),
};

export const DEAL_STATUSES = ['OPEN', 'WON', 'LOST'] as const;
export type DealStatus = (typeof DEAL_STATUSES)[number];

export interface Deal {
  id: string;
  tenantId: string;
  name: string;
  description?: string | null;
  pipelineId: string;
  stageId: string;
  customerId?: string | null;
  leadId?: string | null;
  value: number;
  currency: string;
  probability: number;
  expectedCloseDate?: string | null;
  actualCloseDate?: string | null;
  status: DealStatus;
  ownerId?: string | null;
  teamId?: string | null;
  createdAt: string;
  updatedAt: string;
  pipeline?: { id: string; name: string } | null;
  stage?: { id: string; name: string; probability: number; color?: string | null; isClosed: boolean; isWon: boolean } | null;
  customer?: { id: string; companyName?: string | null; firstName: string; lastName?: string | null } | null;
  lead?: { id: string; firstName: string; lastName?: string | null; company?: string | null } | null;
  owner?: { id: string; firstName: string; lastName: string; email: string } | null;
  team?: { id: string; name: string } | null;
  tags?: Array<{ id: string; name: string; color?: string | null }>;
  history?: DealHistoryItem[];
  _count?: { activities: number; notes: number; documents: number; tasks: number };
}

export interface DealHistoryItem {
  id: string;
  fromStageId?: string | null;
  toStageId?: string | null;
  fromValue?: number | null;
  toValue?: number | null;
  note?: string | null;
  createdAt: string;
}

export interface DealListQuery {
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  search?: string;
  pipelineId?: string;
  stageId?: string;
  status?: DealStatus;
  customerId?: string;
  ownerId?: string;
  teamId?: string;
  minValue?: number;
  maxValue?: number;
  expectedBefore?: string;
  from?: string;
  to?: string;
  [key: string]: string | number | boolean | undefined;
}

export interface DealPayload {
  name: string;
  description?: string;
  pipelineId: string;
  stageId?: string;
  customerId?: string;
  leadId?: string;
  value?: number;
  currency?: string;
  probability?: number;
  expectedCloseDate?: string;
  ownerId?: string;
  teamId?: string;
  tagIds?: string[];
}

export const dealsApi = {
  list: (query: DealListQuery) => apiGet<Deal[]>('/deals', query),
  get: (id: string) => apiGet<Deal>(`/deals/${id}`),
  history: (id: string) => apiGet<DealHistoryItem[]>(`/deals/${id}/history`),
  create: (payload: DealPayload) => apiPost<Deal>('/deals', payload),
  update: (id: string, payload: Partial<DealPayload>) => apiPatch<Deal>(`/deals/${id}`, payload),
  moveStage: (id: string, stageId: string, note?: string) =>
    apiPost<Deal>(`/deals/${id}/move-stage`, { stageId, note }),
  win: (id: string, note?: string) => apiPost<Deal>(`/deals/${id}/win`, { note }),
  lose: (id: string, note?: string) => apiPost<Deal>(`/deals/${id}/lose`, { note }),
  assign: (id: string, ownerId?: string, teamId?: string) =>
    apiPatch<Deal>(`/deals/${id}/assign`, { ownerId, teamId }),
  remove: (id: string) => apiDelete<{ deleted: true }>(`/deals/${id}`),
};
