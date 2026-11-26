import { apiGet } from './client';
import type { UserOption, TeamOption } from '@/lib/api/associations';
import type { Customer } from '@/lib/api/customers';
import type { Contact } from '@/lib/api/customers';
import type { Lead } from '@/lib/api/leads';
import type { Deal } from '@/lib/api/sales';

export const optionsApi = {
  users: () => apiGet<UserOption[]>('/users', { limit: 100 }),
  teams: () => apiGet<TeamOption[]>('/teams', { limit: 100 }),
  customers: () => apiGet<Customer[]>('/customers', { limit: 100 }),
  contacts: () => apiGet<Contact[]>('/contacts', { limit: 100 }),
  leads: () => apiGet<Lead[]>('/leads', { limit: 100 }),
  deals: () => apiGet<Deal[]>('/deals', { limit: 100 }),
};

export interface Option {
  value: string;
  label: string;
}

export function optionLabel(firstName?: string | null, lastName?: string | null): string {
  return `${firstName ?? ''} ${lastName ?? ''}`.trim() || 'Unknown';
}
