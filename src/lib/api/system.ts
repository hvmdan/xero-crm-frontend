import { apiGet, apiPost, apiPatch, apiDelete, apiRequest, apiBlob, downloadFile } from './client';

export interface DocumentRecord {
  id: string;
  tenantId: string;
  name: string;
  originalName: string;
  mimeType: string;
  size: number;
  storageKey: string;
  storageProvider: string;
  url?: string | null;
  checksum?: string | null;
  uploadedById?: string | null;
  customerId?: string | null;
  contactId?: string | null;
  leadId?: string | null;
  dealId?: string | null;
  metadata?: Record<string, unknown> | null;
  createdAt: string;
}

export interface DocumentListQuery {
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  search?: string;
  entityType?: string;
  entityId?: string;
  [key: string]: string | number | boolean | undefined;
}

export const filesApi = {
  list: (query: DocumentListQuery) => apiGet<DocumentRecord[]>('/files', query),
  get: (id: string) => apiGet<DocumentRecord>(`/files/${id}`),
  upload: (formData: FormData) =>
    apiRequest<DocumentRecord>('/files/upload', { method: 'POST', body: formData }),
  remove: (id: string) => apiDelete<{ deleted: true }>(`/files/${id}`),
  blob: (id: string) => apiBlob(`/files/${id}/download`),
  download: (id: string, filename: string) => downloadFile(`/files/${id}/download`, filename),
};

export const INTEGRATION_PROVIDERS = [
  'SMTP',
  'WHATSAPP_CLOUD',
  'STRIPE',
  'SLACK',
  'ZAPIER',
  'SALESFORCE',
  'CUSTOM',
] as const;
export type IntegrationProvider = (typeof INTEGRATION_PROVIDERS)[number];

export interface IntegrationRecord {
  id: string;
  provider: IntegrationProvider;
  name?: string | null;
  config: Record<string, unknown> | null;
  status: 'ACTIVE' | 'INACTIVE' | 'ERROR';
  lastSyncAt?: string | null;
  error?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface IntegrationPayload {
  provider: IntegrationProvider;
  name?: string;
  config?: Record<string, unknown>;
  credentials?: string;
}

export const integrationsApi = {
  list: (query: { page?: number; limit?: number; sortOrder?: 'asc' | 'desc' } = {}) =>
    apiGet<IntegrationRecord[]>('/integrations', query),
  get: (id: string) => apiGet<IntegrationRecord>(`/integrations/${id}`),
  upsert: (payload: IntegrationPayload) => apiPost<IntegrationRecord>('/integrations', payload),
  update: (id: string, payload: Partial<IntegrationPayload> & { status?: string }) =>
    apiPatch<IntegrationRecord>(`/integrations/${id}`, payload),
  remove: (id: string) => apiDelete<{ deleted: true }>(`/integrations/${id}`),
};

export interface ApiKeyRecord {
  id: string;
  name: string;
  prefix: string;
  scopes: string[];
  status: 'ACTIVE' | 'REVOKED' | 'EXPIRED';
  lastUsedAt?: string | null;
  expiresAt?: string | null;
  createdAt: string;
}

export interface ApiKeyCreateResult extends ApiKeyRecord {
  key: string;
}

export const apiKeysApi = {
  list: (query: { page?: number; limit?: number; sortOrder?: 'asc' | 'desc' } = {}) =>
    apiGet<ApiKeyRecord[]>('/api-keys', query),
  get: (id: string) => apiGet<ApiKeyRecord>(`/api-keys/${id}`),
  create: (payload: { name: string; scopes: string[]; expiresAt?: string }) =>
    apiPost<ApiKeyCreateResult>('/api-keys', payload),
  revoke: (id: string) => apiPost<{ revoked: true }>(`/api-keys/${id}/revoke`),
};

export interface WebhookRecord {
  id: string;
  name: string;
  url: string;
  events: string[];
  status: 'ACTIVE' | 'INACTIVE';
  createdAt: string;
  updatedAt: string;
  _count?: { deliveries: number };
}

export interface WebhookCreateResult extends WebhookRecord {
  secret: string;
}

export interface WebhookDelivery {
  id: string;
  webhookId: string;
  event: string;
  status: 'PENDING' | 'RETRYING' | 'SUCCESS' | 'FAILED';
  responseCode?: number | null;
  responseBody?: string | null;
  attempts: number;
  nextRetryAt?: string | null;
  deliveredAt?: string | null;
  error?: string | null;
  createdAt: string;
}

export const webhooksApi = {
  list: (query: { page?: number; limit?: number; sortOrder?: 'asc' | 'desc' } = {}) =>
    apiGet<WebhookRecord[]>('/webhooks', query),
  create: (payload: { name: string; url: string; events: string[]; secret?: string }) =>
    apiPost<WebhookCreateResult>('/webhooks', payload),
  update: (id: string, payload: Partial<{ name: string; url: string; events: string[]; secret: string; status: 'ACTIVE' | 'INACTIVE' }>) =>
    apiPatch<WebhookRecord>(`/webhooks/${id}`, payload),
  remove: (id: string) => apiDelete<{ deleted: true }>(`/webhooks/${id}`),
  deliveries: (query: { page?: number; limit?: number; webhookId?: string; status?: string } = {}) =>
    apiGet<WebhookDelivery[]>('/webhooks/deliveries', query),
  retryDelivery: (id: string) => apiPost<{ retried: true }>(`/webhooks/deliveries/${id}/retry`),
};

export interface OrganizationSettings {
  name: string;
  plan: string;
  status: string;
  settings: Record<string, unknown>;
}

export const settingsApi = {
  get: () => apiGet<OrganizationSettings>('/settings'),
  update: (settings: Record<string, unknown>) =>
    apiPatch<{ id: string; settings: Record<string, unknown> }>('/settings', { settings }),
};
