import { apiGet, apiPost, apiPatch, apiDelete } from './client';

export const TASK_STATUSES = ['PENDING', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const TASK_PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'] as const;
export type TaskPriority = (typeof TASK_PRIORITIES)[number];

export const REMINDER_CHANNELS = ['IN_APP', 'EMAIL', 'WHATSAPP', 'PUSH'] as const;
export type ReminderChannel = (typeof REMINDER_CHANNELS)[number];

export const ACTIVITY_TYPES = [
  'CALL',
  'MEETING',
  'EMAIL',
  'SMS',
  'WHATSAPP',
  'NOTE',
  'STATUS_CHANGE',
  'DOCUMENT',
  'OTHER',
] as const;
export type ActivityType = (typeof ACTIVITY_TYPES)[number];

export interface Reminder {
  id: string;
  taskId: string;
  tenantId: string;
  remindAt: string;
  channel: ReminderChannel;
  status: 'PENDING' | 'SENT' | 'CANCELLED' | 'FAILED';
  sentAt?: string | null;
  jobId?: string | null;
  error?: string | null;
  createdAt: string;
}

export interface Task {
  id: string;
  tenantId: string;
  title: string;
  description?: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  dueAt?: string | null;
  completedAt?: string | null;
  assigneeId?: string | null;
  customerId?: string | null;
  contactId?: string | null;
  leadId?: string | null;
  dealId?: string | null;
  createdAt: string;
  updatedAt: string;
  assignee?: { id: string; firstName: string; lastName: string; email: string } | null;
  customer?: { id: string; companyName?: string | null; firstName?: string } | null;
  lead?: { id: string; firstName: string; lastName?: string | null } | null;
  deal?: { id: string; name: string } | null;
  reminders?: Reminder[];
}

export interface TaskListQuery {
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  search?: string;
  status?: TaskStatus;
  priority?: TaskPriority;
  assigneeId?: string;
  customerId?: string;
  leadId?: string;
  dealId?: string;
  overdue?: boolean;
  dueBefore?: string;
  from?: string;
  to?: string;
  [key: string]: string | number | boolean | undefined;
}

export interface TaskPayload {
  title: string;
  description?: string;
  status?: TaskStatus;
  priority?: TaskPriority;
  dueAt?: string;
  assigneeId?: string;
  customerId?: string;
  contactId?: string;
  leadId?: string;
  dealId?: string;
  reminders?: Array<{ remindAt: string; channel?: ReminderChannel }>;
}

export const tasksApi = {
  list: (query: TaskListQuery) => apiGet<Task[]>('/tasks', query),
  get: (id: string) => apiGet<Task>(`/tasks/${id}`),
  create: (payload: TaskPayload) => apiPost<Task>('/tasks', payload),
  update: (id: string, payload: Partial<TaskPayload>) => apiPatch<Task>(`/tasks/${id}`, payload),
  complete: (id: string) => apiPost<Task>(`/tasks/${id}/complete`),
  remove: (id: string) => apiDelete<{ deleted: true }>(`/tasks/${id}`),
  addReminder: (taskId: string, remindAt: string, channel: ReminderChannel) =>
    apiPost<Reminder>(`/tasks/${taskId}/reminders`, { remindAt, channel }),
  removeReminder: (taskId: string, reminderId: string) =>
    apiDelete<{ deleted: true }>(`/tasks/${taskId}/reminders/${reminderId}`),
};

export interface Activity {
  id: string;
  tenantId: string;
  type: ActivityType;
  subject?: string | null;
  body?: string | null;
  occurredAt: string;
  actorId?: string | null;
  customerId?: string | null;
  contactId?: string | null;
  leadId?: string | null;
  dealId?: string | null;
  metadata?: Record<string, unknown> | null;
  createdAt: string;
}

export interface ActivityListQuery {
  page?: number;
  limit?: number;
  sortOrder?: 'asc' | 'desc';
  search?: string;
  type?: ActivityType;
  customerId?: string;
  contactId?: string;
  leadId?: string;
  dealId?: string;
  from?: string;
  to?: string;
  [key: string]: string | number | boolean | undefined;
}

export interface ActivityPayload {
  type: ActivityType;
  subject?: string;
  body?: string;
  occurredAt?: string;
  customerId?: string;
  contactId?: string;
  leadId?: string;
  dealId?: string;
}

export const activitiesApi = {
  list: (query: ActivityListQuery) => apiGet<Activity[]>('/activities', query),
  get: (id: string) => apiGet<Activity>(`/activities/${id}`),
  timeline: (entityType: 'customer' | 'contact' | 'lead' | 'deal', entityId: string) =>
    apiGet<Activity[]>(`/activities/timeline/${entityType}/${entityId}`),
  create: (payload: ActivityPayload) => apiPost<Activity>('/activities', payload),
  update: (id: string, payload: Partial<ActivityPayload>) => apiPatch<Activity>(`/activities/${id}`, payload),
  remove: (id: string) => apiDelete<{ deleted: true }>(`/activities/${id}`),
};
