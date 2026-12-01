import { apiGet, apiPost } from './client';

export type AiEntityType = 'customer' | 'lead' | 'deal';
export type AiPriority = 'HIGH' | 'MEDIUM' | 'LOW';

export interface LeadScoringResult {
  leadId: string;
  score: number;
  rationale: string;
  factors: Array<{ label: string; points: number }>;
  previousScore: number | null;
}

export interface SummarizationResult {
  customerId: string;
  summary: string;
  highlights: string[];
  counts: {
    activities: number;
    notes: number;
    deals: number;
    openDeals: number;
    openTasks: number;
  };
}

export interface Recommendation {
  action: string;
  reason: string;
  priority: AiPriority;
}

export interface RecommendationResult {
  entityType: AiEntityType;
  entityId: string;
  recommendations: Recommendation[];
}

export interface AiStatus {
  implemented: boolean;
  configuredProvider: string;
  activeProvider: string;
  capabilities: string[];
}

export const aiApi = {
  status: () => apiGet<AiStatus>('/ai/status'),
  scoreLead: (leadId: string) => apiPost<LeadScoringResult>(`/ai/score-lead/${leadId}`),
  summarize: (customerId: string) => apiPost<SummarizationResult>(`/ai/summarize/${customerId}`),
  recommend: (entityType: AiEntityType, entityId: string) =>
    apiPost<RecommendationResult>(`/ai/recommend/${entityType}/${entityId}`),
};
