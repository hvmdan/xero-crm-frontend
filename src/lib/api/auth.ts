import { apiGet, apiPost, apiRequest, getRefreshToken } from './client';
import type { ApiResult, AuthResult, AuthUser } from './types';

export interface LoginPayload {
  email: string;
  password: string;
  tenantSlug?: string;
  totpCode?: string;
  recoveryCode?: string;
}

export interface RegisterPayload {
  tenantName: string;
  tenantSlug?: string;
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  phone?: string;
}

export const authApi = {
  login: (payload: LoginPayload) =>
    apiRequest<AuthResult>('/auth/login', { method: 'POST', json: payload, skipAuth: true }),

  register: (payload: RegisterPayload) =>
    apiRequest<AuthResult>('/auth/register', { method: 'POST', json: payload, skipAuth: true }),

  profile: () => apiGet<AuthUser>('/auth/profile'),

  logout: () =>
    apiPost<{ loggedOut: true }>('/auth/logout', {
      refreshToken: getRefreshToken() ?? undefined,
    }),

  logoutAll: () => apiPost<{ revoked: number }>('/auth/logout-all'),

  verifyEmail: (token: string) => apiPost<{ verified: true }>('/auth/verify-email', { token }),

  resendVerification: () => apiPost<{ sent: true }>('/auth/resend-verification'),

  forgotPassword: (email: string, tenantSlug?: string) =>
    apiPost<{ message: string }>('/auth/forgot-password', { email, tenantSlug }),

  resetPassword: (token: string, newPassword: string) =>
    apiPost<{ reset: true }>('/auth/reset-password', { token, newPassword }),

  changePassword: (currentPassword: string, newPassword: string) =>
    apiRequest<{ changed: true }>('/auth/password', {
      method: 'PATCH',
      json: { currentPassword, newPassword },
    }),

  sessions: () =>
    apiGet<Array<{
      id: string;
      ip?: string | null;
      userAgent?: string | null;
      lastActiveAt: string;
      expiresAt: string;
      createdAt: string;
      revokedAt?: string | null;
    }>>('/auth/sessions', { limit: 50 }),

  enableTwoFactor: () =>
    apiPost<{ secret: string; otpauthUrl: string }>('/auth/2fa/enable'),

  verifyTwoFactor: (code: string) => apiPost<{ enabled: true; recoveryCodes: string[] }>('/auth/2fa/verify', { code }),

  disableTwoFactor: (password: string, code: string) =>
    apiPost<{ enabled: false }>('/auth/2fa/disable', { password, code }),

  regenerateRecoveryCodes: (password: string, code: string) =>
    apiPost<{ recoveryCodes: string[] }>('/auth/2fa/recovery-codes/regenerate', { password, code }),
};

export type AuthResponse = ApiResult<AuthResult>;
