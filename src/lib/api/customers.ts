import { apiGet, apiPatch, apiPost, apiDelete } from './client';

export type CustomerType = 'COMPANY' | 'INDIVIDUAL';
export type CustomerStatus = 'ACTIVE' | 'INACTIVE' | 'ARCHIVED';

export interface Customer {
  id: string;
  tenantId: string;
  type: CustomerType;
  companyName?: string | null;
  firstName: string;
  lastName?: string | null;
  email?: string | null;
  phone?: string | null;
  website?: string | null;
  industry?: string | null;
  status: CustomerStatus;
  source?: string | null;
  address?: Record<string, unknown> | null;
  ownerId?: string | null;
  teamId?: string | null;
  createdAt: string;
  updatedAt: string;
  owner?: { id: string; firstName: string; lastName: string; email: string } | null;
  team?: { id: string; name: string } | null;
  tags: Array<{ id: string; name: string; color?: string | null }>;
  _count?: {
    contacts: number;
    deals: number;
    leads: number;
    activities: number;
    notes: number;
  };
  contacts?: Contact[];
}

export interface Contact {
  id: string;
  tenantId: string;
  customerId: string;
  firstName: string;
  lastName?: string | null;
  email?: string | null;
  phone?: string | null;
  jobTitle?: string | null;
  isPrimary: boolean;
  notes?: string | null;
  createdAt: string;
  updatedAt: string;
  customer?: { id: string; companyName?: string | null; firstName?: string; lastName?: string | null } | null;
}

export interface CustomerHistoryItem {
  kind: 'activity' | 'note' | 'email' | 'whatsapp';
  at: string;
  data: Record<string, unknown>;
}

export interface CustomerListQuery {
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  search?: string;
  status?: CustomerStatus;
  type?: CustomerType;
  ownerId?: string;
  teamId?: string;
  tagId?: string;
  from?: string;
  to?: string;
  [key: string]: string | number | boolean | undefined;
}

export interface CustomerPayload {
  type: CustomerType;
  companyName?: string;
  firstName: string;
  lastName?: string;
  email?: string;
  phone?: string;
  website?: string;
  industry?: string;
  status?: CustomerStatus;
  source?: string;
  ownerId?: string;
  teamId?: string;
  tagIds?: string[];
}

export const customersApi = {
  list: (query: CustomerListQuery) => apiGet<Customer[]>('/customers', query),
  get: (id: string) => apiGet<Customer>(`/customers/${id}`),
  history: (id: string, limit = 50) =>
    apiGet<CustomerHistoryItem[]>(`/customers/${id}/history`, { limit }),
  create: (payload: CustomerPayload) => apiPost<Customer>('/customers', payload),
  update: (id: string, payload: Partial<CustomerPayload>) =>
    apiPatch<Customer>(`/customers/${id}`, payload),
  remove: (id: string) => apiDelete<{ deleted: true }>(`/customers/${id}`),
  assign: (id: string, ownerId?: string, teamId?: string) =>
    apiPatch<Customer>(`/customers/${id}/assign`, { ownerId, teamId }),
  setTags: (id: string, tagIds: string[]) =>
    apiPatch<Customer>(`/customers/${id}/tags`, { tagIds }),
};

export const contactsApi = {
  listContacts: (query: {
    page?: number;
    limit?: number;
    sortOrder?: 'asc' | 'desc';
    search?: string;
    customerId?: string;
    [key: string]: string | number | boolean | undefined;
  }) => apiGet<Contact[]>('/contacts', query),
  getContact: (id: string) => apiGet<Contact>(`/contacts/${id}`),
  byCustomer: (customerId: string) =>
    apiGet<Contact[]>(`/customers/${customerId}/contacts`),
  createContact: (payload: ContactPayload) => apiPost<Contact>('/contacts', payload),
  updateContact: (id: string, payload: Partial<ContactPayload>) =>
    apiPatch<Contact>(`/contacts/${id}`, payload),
  removeContact: (id: string) => apiDelete<{ deleted: true }>(`/contacts/${id}`),
};

export interface ContactPayload {
  customerId: string;
  firstName: string;
  lastName?: string;
  email?: string;
  phone?: string;
  jobTitle?: string;
  isPrimary?: boolean;
  notes?: string;
}
