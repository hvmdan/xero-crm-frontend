import { apiGet } from './client';

export interface DealSummary {
  id: string;
  name: string;
  value: number;
  currency: string;
  status: string;
  probability: number;
  updatedAt?: string;
  stage?: { name: string } | null;
}

export interface ActivityRecord {
  id: string;
  type: string;
  subject?: string | null;
  body?: string | null;
  occurredAt: string;
}

export interface NoteRecord {
  id: string;
  content: string;
  isPinned: boolean;
  createdAt: string;
}

export interface TagRecord {
  id: string;
  name: string;
  color?: string | null;
}

export interface UserOption {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
}

export interface TeamOption {
  id: string;
  name: string;
}

export interface TaskRecord {
  id: string;
  title: string;
  status: string;
  priority: string;
  dueAt?: string | null;
  createdAt: string;
}

export interface PipelineOption {
  id: string;
  name: string;
  isDefault?: boolean;
  stages?: StageOption[];
}

export interface StageOption {
  id: string;
  pipelineId: string;
  name: string;
  position: number;
}

export const associationsApi = {
  dealsForCustomer: (customerId: string) =>
    apiGet<DealSummary[]>('/deals', {
      customerId,
      limit: 5,
      sortBy: 'updatedAt',
      sortOrder: 'desc',
    }),

  activitiesForContact: (contactId: string) =>
    apiGet<ActivityRecord[]>('/activities', {
      contactId,
      limit: 10,
      sortOrder: 'desc',
    }),

  notesForCustomer: (customerId: string) =>
    apiGet<NoteRecord[]>('/notes', { customerId, limit: 10, sortOrder: 'desc' }),

  activitiesForLead: (leadId: string) =>
    apiGet<ActivityRecord[]>('/activities', { leadId, limit: 10, sortOrder: 'desc' }),

  notesForLead: (leadId: string) =>
    apiGet<NoteRecord[]>('/notes', { leadId, limit: 10, sortOrder: 'desc' }),

  tasksForLead: (leadId: string) =>
    apiGet<TaskRecord[]>('/tasks', { leadId, limit: 10, sortBy: 'dueAt', sortOrder: 'asc' }),

  activitiesForDeal: (dealId: string) =>
    apiGet<ActivityRecord[]>('/activities', { dealId, limit: 10, sortOrder: 'desc' }),

  notesForDeal: (dealId: string) =>
    apiGet<NoteRecord[]>('/notes', { dealId, limit: 10, sortOrder: 'desc' }),

  pipelines: () => apiGet<PipelineOption[]>('/pipelines', { limit: 100 }),
  pipelineStages: async (pipelineId: string): Promise<StageOption[]> => {
    const response = await apiGet<{ stages: StageOption[] }>(`/pipelines/${pipelineId}`);
    return response.data.stages;
  },

  tags: () => apiGet<TagRecord[]>('/tags', { limit: 100 }),
  users: () => apiGet<UserOption[]>('/users', { limit: 100 }),
  teams: () => apiGet<TeamOption[]>('/teams', { limit: 100 }),
};
