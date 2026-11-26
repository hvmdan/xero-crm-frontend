import { apiGet, apiPost, apiPatch, apiDelete } from './client';

export const NOTIFICATION_CHANNELS = ['IN_APP', 'EMAIL', 'WHATSAPP', 'PUSH'] as const;
export type NotificationChannel = (typeof NOTIFICATION_CHANNELS)[number];

export const NOTIFICATION_STATUSES = ['PENDING', 'SENT', 'READ', 'FAILED'] as const;
export type NotificationStatus = (typeof NOTIFICATION_STATUSES)[number];

export interface NotificationRecord {
  id: string;
  tenantId: string;
  userId: string;
  type: string;
  channel: NotificationChannel;
  title: string;
  body?: string | null;
  data?: Record<string, unknown> | null;
  status: NotificationStatus;
  readAt?: string | null;
  sentAt?: string | null;
  error?: string | null;
  createdAt: string;
}

export interface NotificationPreference {
  id: string;
  channel: NotificationChannel;
  category: string;
  enabled: boolean;
}

export const notificationsApi = {
  list: (query: { page?: number; limit?: number; sortOrder?: 'asc' | 'desc'; unread?: boolean } = {}) =>
    apiGet<NotificationRecord[]>('/notifications', query),
  unreadCount: () => apiGet<number>('/notifications/unread-count'),
  get: (id: string) => apiGet<NotificationRecord>(`/notifications/${id}`),
  markRead: (id: string) => apiPatch<NotificationRecord>(`/notifications/${id}/read`),
  markAllRead: () => apiPatch<{ marked: number }>('/notifications/read-all'),
  remove: (id: string) => apiDelete<{ deleted: true }>(`/notifications/${id}`),
  preferences: () => apiGet<NotificationPreference[]>('/notifications/preferences'),
  setPreferences: (preferences: Array<{ channel: NotificationChannel; category?: string; enabled: boolean }>) =>
    apiPatch<NotificationPreference[]>('/notifications/preferences', { preferences }),
};

export const EMAIL_STATUSES = ['QUEUED', 'SENT', 'DELIVERED', 'BOUNCED', 'FAILED'] as const;
export type EmailStatus = (typeof EMAIL_STATUSES)[number];

export interface EmailMessage {
  id: string;
  tenantId: string;
  to: string;
  cc?: string | null;
  from?: string | null;
  subject: string;
  html?: string | null;
  text?: string | null;
  templateId?: string | null;
  status: EmailStatus;
  providerMessageId?: string | null;
  attempts: number;
  lastError?: string | null;
  sentAt?: string | null;
  metadata?: unknown;
  createdAt: string;
}

export interface EmailTemplate {
  id: string;
  slug: string;
  name: string;
  subject: string;
  html: string;
  variables?: unknown;
  isActive: boolean;
}

export interface SendEmailPayload {
  to: string;
  cc?: string;
  subject: string;
  html?: string;
  text?: string;
  templateSlug?: string;
  customerId?: string;
  variables?: Record<string, unknown>;
}

export const emailApi = {
  messages: (query: { page?: number; limit?: number; sortOrder?: 'asc' | 'desc' } = {}) =>
    apiGet<EmailMessage[]>('/email/messages', query),
  templates: () => apiGet<EmailTemplate[]>('/email/templates', { limit: 100 }),
  send: (payload: SendEmailPayload) => apiPost<{ id: string; status: EmailStatus }>('/email/send', payload),
};

export const WHATSAPP_STATUSES = ['QUEUED', 'SENT', 'DELIVERED', 'READ', 'FAILED'] as const;
export type WhatsAppStatus = (typeof WHATSAPP_STATUSES)[number];

export interface WhatsAppMessage {
  id: string;
  tenantId: string;
  to: string;
  direction: 'INBOUND' | 'OUTBOUND';
  templateName?: string | null;
  content: Record<string, unknown>;
  status: WhatsAppStatus;
  providerMessageId?: string | null;
  conversationId?: string | null;
  error?: string | null;
  customerId?: string | null;
  createdById?: string | null;
  sentAt?: string | null;
  createdAt: string;
}

export interface SendWhatsAppPayload {
  to: string;
  content: Record<string, unknown>;
  templateName?: string;
  customerId?: string;
}

export const whatsappApi = {
  messages: (query: { page?: number; limit?: number; sortOrder?: 'asc' | 'desc'; to?: string; customerId?: string } = {}) =>
    apiGet<WhatsAppMessage[]>('/whatsapp/messages', query),
  get: (id: string) => apiGet<WhatsAppMessage>(`/whatsapp/messages/${id}`),
  send: (payload: SendWhatsAppPayload) => apiPost<WhatsAppMessage>('/whatsapp/messages', payload),
};
