import { apiGet, apiPost, apiPatch, apiDelete } from './client';

export const USER_STATUSES = ['INVITED', 'ACTIVE', 'INACTIVE', 'SUSPENDED'] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

export const TEAM_ROLES = ['MEMBER', 'LEAD'] as const;
export type TeamRole = (typeof TEAM_ROLES)[number];

export interface UserRecord {
  id: string;
  tenantId: string;
  email: string;
  firstName: string;
  lastName: string;
  phone?: string | null;
  avatarUrl?: string | null;
  status: UserStatus;
  emailVerifiedAt?: string | null;
  twoFactorEnabled?: boolean;
  departmentId?: string | null;
  lastLoginAt?: string | null;
  createdAt: string;
  updatedAt: string;
  roles: Array<{ id: string; name: string }>;
  teamMemberships: Array<{ teamId: string; role: TeamRole; team: { name: string } }>;
}

export interface UserListQuery {
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  search?: string;
  status?: UserStatus;
  role?: string;
  teamId?: string;
  departmentId?: string;
  [key: string]: string | number | boolean | undefined;
}

export interface UserPayload {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  phone?: string;
  roleIds?: string[];
  teamIds?: string[];
  departmentId?: string;
}

export const usersApi = {
  list: (query: UserListQuery) => apiGet<UserRecord[]>('/users', query),
  get: (id: string) => apiGet<UserRecord>(`/users/${id}`),
  updateProfile: (payload: { firstName?: string; lastName?: string; phone?: string; avatarUrl?: string }) =>
    apiPatch<UserRecord>('/users/me', payload),
  create: (payload: UserPayload) => apiPost<UserRecord>('/users', payload),
  update: (id: string, payload: Partial<Omit<UserPayload, 'password'>>) =>
    apiPatch<UserRecord>(`/users/${id}`, payload),
  setStatus: (id: string, status: UserStatus) => apiPatch<UserRecord>(`/users/${id}/status`, { status }),
  assignRoles: (id: string, roleIds: string[]) =>
    apiPatch<UserRecord>(`/users/${id}/roles`, { roleIds }),
  assignTeams: (id: string, teamIds: string[]) =>
    apiPatch<UserRecord>(`/users/${id}/teams`, { teamIds }),
  remove: (id: string) => apiDelete<{ deleted: true; id: string }>(`/users/${id}`),
};

export interface Team {
  id: string;
  tenantId: string;
  name: string;
  description?: string | null;
  createdAt: string;
  updatedAt: string;
  _count?: { members: number; customers: number; leads: number; deals: number };
  members?: Array<{
    role: TeamRole;
    joinedAt: string;
    user: { id: string; email: string; firstName: string; lastName: string; status: UserStatus };
  }>;
}

export const teamsApi = {
  list: (query: { page?: number; limit?: number; search?: string; sortOrder?: 'asc' | 'desc' } = {}) =>
    apiGet<Team[]>('/teams', query),
  get: (id: string) => apiGet<Team>(`/teams/${id}`),
  create: (payload: { name: string; description?: string; memberIds?: string[] }) =>
    apiPost<Team>('/teams', payload),
  update: (id: string, payload: { name?: string; description?: string }) =>
    apiPatch<Team>(`/teams/${id}`, payload),
  addMember: (id: string, userId: string, role: TeamRole) =>
    apiPost<{ role: TeamRole }>(`/teams/${id}/members`, { userId, role }),
  removeMember: (id: string, userId: string) =>
    apiDelete<{ removed: true }>(`/teams/${id}/members/${userId}`),
  remove: (id: string) => apiDelete<{ deleted: true }>(`/teams/${id}`),
};

export interface Department {
  id: string;
  tenantId: string;
  name: string;
  description?: string | null;
  parentId?: string | null;
  managerId?: string | null;
  createdAt?: string;
  updatedAt?: string;
  parent?: { id: string; name: string } | null;
  children?: Array<{ id: string; name: string }>;
  _count?: { users: number; children: number };
}

export const departmentsApi = {
  list: (query: { page?: number; limit?: number; search?: string; sortOrder?: 'asc' | 'desc' } = {}) =>
    apiGet<Department[]>('/departments', query),
  tree: () =>
    apiGet<Array<{ id: string; name: string; parentId: string | null; managerId: string | null }>>('/departments/tree'),
  get: (id: string) => apiGet<Department>(`/departments/${id}`),
  create: (payload: { name: string; description?: string; parentId?: string }) =>
    apiPost<Department>('/departments', payload),
  update: (id: string, payload: { name?: string; description?: string; parentId?: string }) =>
    apiPatch<Department>(`/departments/${id}`, payload),
  remove: (id: string) => apiDelete<{ deleted: true }>(`/departments/${id}`),
};

export interface Permission {
  id: string;
  name: string;
  description?: string | null;
  resource: string;
  action: string;
}

export interface RoleRecord {
  id: string;
  tenantId: string;
  name: string;
  description?: string | null;
  isSystem: boolean;
  permissions: Permission[];
  createdAt?: string;
}

export interface RoleMember {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  status: UserStatus;
}

export const rbacApi = {
  roles: (query: { page?: number; limit?: number; search?: string; sortOrder?: 'asc' | 'desc' } = {}) =>
    apiGet<RoleRecord[]>('/roles', query),
  role: (id: string) => apiGet<RoleRecord>(`/roles/${id}`),
  roleMembers: (id: string) => apiGet<RoleMember[]>(`/roles/${id}/members`),
  createRole: (payload: { name: string; description?: string; permissionIds?: string[] }) =>
    apiPost<RoleRecord>('/roles', payload),
  updateRole: (id: string, payload: { name?: string; description?: string }) =>
    apiPatch<RoleRecord>(`/roles/${id}`, payload),
  assignPermissions: (id: string, permissionIds: string[]) =>
    apiPatch<RoleRecord>(`/roles/${id}/permissions`, { permissionIds }),
  removeRole: (id: string) => apiDelete<{ deleted: true }>(`/roles/${id}`),
  permissions: () => apiGet<Permission[]>('/permissions', { limit: 200 }),
};
