import { apiGet, apiPost, apiPatch, apiDelete } from './client';

export const WORKFLOW_STATUSES = ['DRAFT', 'ACTIVE', 'INACTIVE'] as const;
export type WorkflowStatus = (typeof WORKFLOW_STATUSES)[number];

export const WORKFLOW_TRIGGERS = [
  'LEAD_CREATED', 'LEAD_UPDATED', 'LEAD_QUALIFIED', 'DEAL_CREATED', 'DEAL_STAGE_CHANGED',
  'DEAL_WON', 'CUSTOMER_CREATED', 'TASK_CREATED', 'TASK_OVERDUE', 'SCHEDULE', 'MANUAL',
] as const;
export type WorkflowTrigger = (typeof WORKFLOW_TRIGGERS)[number];

export const WORKFLOW_ACTION_TYPES = [
  'CREATE_TASK', 'ASSIGN_LEAD', 'SCHEDULE_FOLLOWUP', 'SEND_NOTIFICATION', 'SEND_EMAIL', 'UPDATE_LEAD_STATUS',
] as const;
export type WorkflowActionType = (typeof WORKFLOW_ACTION_TYPES)[number];

export interface WorkflowRecord {
  id: string;
  name: string;
  description?: string | null;
  trigger: WorkflowTrigger;
  triggerConfig: Record<string, unknown> | null;
  conditions: Array<{ field: string; operator: string; value: unknown }> | null;
  actions: Array<{ type: WorkflowActionType; config: Record<string, unknown> }>;
  status: WorkflowStatus;
  createdById?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface WorkflowExecution {
  id: string;
  workflowId: string;
  status: 'RUNNING' | 'SUCCESS' | 'FAILED' | 'CANCELLED';
  triggerEntityType?: string | null;
  triggerEntityId?: string | null;
  payload?: Record<string, unknown> | null;
  steps?: unknown[] | null;
  error?: string | null;
  startedAt: string;
  finishedAt?: string | null;
  createdAt: string;
}

export interface WorkflowPayload {
  name: string;
  description?: string;
  trigger: WorkflowTrigger;
  triggerConfig?: Record<string, unknown>;
  conditions?: Array<{ field: string; operator: string; value: unknown }>;
  actions: Array<{ type: WorkflowActionType; config: Record<string, unknown> }>;
  status?: WorkflowStatus;
}

export const workflowsApi = {
  list: (query: { page?: number; limit?: number; search?: string; trigger?: WorkflowTrigger; status?: WorkflowStatus; sortOrder?: 'asc' | 'desc' } = {}) =>
    apiGet<WorkflowRecord[]>('/workflows', query),
  get: (id: string) => apiGet<WorkflowRecord>(`/workflows/${id}`),
  create: (payload: WorkflowPayload) => apiPost<WorkflowRecord>('/workflows', payload),
  update: (id: string, payload: Partial<WorkflowPayload>) => apiPatch<WorkflowRecord>(`/workflows/${id}`, payload),
  remove: (id: string) => apiDelete<{ deleted: true }>(`/workflows/${id}`),
  trigger: (id: string, entityType: string, entityId: string) =>
    apiPost<WorkflowExecution>(`/workflows/${id}/trigger`, { entityType, entityId }),
  executions: (query: { page?: number; limit?: number; workflowId?: string; status?: string } = {}) =>
    apiGet<WorkflowExecution[]>('/workflows/executions', query),
  retry: (id: string) => apiPost<{ retried: true }>(`/workflows/executions/${id}/retry`),
};

export const AUDIT_ACTIONS = [
  'CREATE', 'UPDATE', 'DELETE', 'LOGIN', 'LOGOUT', 'LOGIN_FAILED', 'PASSWORD_CHANGE', 'PASSWORD_RESET',
  'TOKEN_REFRESH', 'TWO_FACTOR_ENABLE', 'TWO_FACTOR_DISABLE', 'ROLE_ASSIGN', 'PERMISSION_GRANT',
  'EXPORT', 'WEBHOOK_DELIVERY',
] as const;
export type AuditAction = (typeof AUDIT_ACTIONS)[number];

export interface AuditLogRecord {
  id: string;
  tenantId: string;
  actorId?: string | null;
  actorType: string;
  action: AuditAction;
  entityType: string;
  entityId?: string | null;
  changes?: Record<string, unknown> | null;
  ip?: string | null;
  userAgent?: string | null;
  createdAt: string;
}

export const auditApi = {
  list: (query: { page?: number; limit?: number; sortBy?: string; sortOrder?: 'asc' | 'desc'; search?: string; action?: AuditAction; entityType?: string; actorId?: string } = {}) =>
    apiGet<AuditLogRecord[]>('/audit-logs', query),
};

export const CUSTOM_FIELD_ENTITIES = ['CUSTOMER', 'CONTACT', 'LEAD', 'DEAL', 'TASK'] as const;
export type CustomFieldEntity = (typeof CUSTOM_FIELD_ENTITIES)[number];

export const CUSTOM_FIELD_TYPES = [
  'TEXT', 'TEXTAREA', 'NUMBER', 'DATE', 'DATETIME', 'BOOLEAN', 'SELECT', 'MULTISELECT', 'EMAIL', 'PHONE', 'URL',
] as const;
export type CustomFieldType = (typeof CUSTOM_FIELD_TYPES)[number];

export interface CustomFieldRecord {
  id: string;
  entity: CustomFieldEntity;
  name: string;
  label: string;
  type: CustomFieldType;
  isRequired: boolean;
  isActive: boolean;
  options?: unknown[] | null;
  defaultValue?: unknown;
  position: number;
  createdAt: string;
  updatedAt: string;
}

export interface CustomFieldValue {
  id: string;
  fieldId: string;
  entity: CustomFieldEntity;
  entityId: string;
  value: unknown;
  field?: { name: string; label: string; type: CustomFieldType };
}

export interface CustomFieldPayload {
  entity: CustomFieldEntity;
  name: string;
  label: string;
  type: CustomFieldType;
  isRequired?: boolean;
  options?: unknown[];
  defaultValue?: unknown;
  position?: number;
}

export const customFieldsApi = {
  list: (query: { page?: number; limit?: number; entity?: CustomFieldEntity; search?: string } = {}) =>
    apiGet<CustomFieldRecord[]>('/custom-fields', query),
  get: (id: string) => apiGet<CustomFieldRecord>(`/custom-fields/${id}`),
  create: (payload: CustomFieldPayload) => apiPost<CustomFieldRecord>('/custom-fields', payload),
  update: (id: string, payload: Partial<CustomFieldPayload> & { isActive?: boolean }) =>
    apiPatch<CustomFieldRecord>(`/custom-fields/${id}`, payload),
  remove: (id: string) => apiDelete<{ deleted: true }>(`/custom-fields/${id}`),
  values: (entity: CustomFieldEntity, entityId: string) =>
    apiGet<CustomFieldValue[]>(`/custom-fields/values/${entity}/${entityId}`),
  setValues: (entity: CustomFieldEntity, entityId: string, values: Array<{ fieldId: string; value: unknown }>) =>
    apiPost<CustomFieldValue[]>('/custom-fields/values', { entity, entityId, values }),
};

export interface TagRecord {
  id: string;
  name: string;
  color?: string | null;
  createdAt: string;
}

export const tagsApi = {
  list: (query: { page?: number; limit?: number; search?: string } = {}) => apiGet<TagRecord[]>('/tags', query),
  get: (id: string) => apiGet<TagRecord>(`/tags/${id}`),
  create: (payload: { name: string; color?: string }) => apiPost<TagRecord>('/tags', payload),
  update: (id: string, payload: { name?: string; color?: string }) => apiPatch<TagRecord>(`/tags/${id}`, payload),
  remove: (id: string) => apiDelete<{ deleted: true }>(`/tags/${id}`),
};
