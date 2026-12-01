import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { useAuth } from '@/providers/AuthProvider';

vi.mock('@/providers/AuthProvider', () => ({ useAuth: vi.fn() }));

const mockedUseAuth = vi.mocked(useAuth);

function authValue(overrides: Partial<ReturnType<typeof useAuth>> = {}) {
  return {
    status: 'authenticated',
    user: null,
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
    refreshUser: vi.fn(),
    hasPermission: () => true,
    hasRole: () => true,
    ...overrides,
  } as ReturnType<typeof useAuth>;
}

function renderRoutes(initialPath: string) {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <Routes>
        <Route path="/login" element={<div>Login screen</div>} />
        <Route path="/forbidden" element={<div>Forbidden screen</div>} />
        <Route
          path="/protected"
          element={
            <ProtectedRoute permission="leads:read">
              <div>Secret content</div>
            </ProtectedRoute>
          }
        />
        <Route
          path="/plain"
          element={
            <ProtectedRoute>
              <div>Plain content</div>
            </ProtectedRoute>
          }
        />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  mockedUseAuth.mockReset();
});

describe('ProtectedRoute', () => {
  it('shows a session-restoring state while the session is loading', () => {
    mockedUseAuth.mockReturnValue(authValue({ status: 'loading' }));

    renderRoutes('/protected');

    expect(screen.getByText(/Restoring session/)).toBeInTheDocument();
    expect(screen.queryByText('Secret content')).toBeNull();
  });

  it('redirects unauthenticated users to the login page', () => {
    mockedUseAuth.mockReturnValue(authValue({ status: 'unauthenticated' }));

    renderRoutes('/protected');

    expect(screen.getByText('Login screen')).toBeInTheDocument();
    expect(screen.queryByText('Secret content')).toBeNull();
  });

  it('redirects to the forbidden page when the permission is missing', () => {
    mockedUseAuth.mockReturnValue(authValue({ status: 'authenticated', hasPermission: () => false }));

    renderRoutes('/protected');

    expect(screen.getByText('Forbidden screen')).toBeInTheDocument();
    expect(screen.queryByText('Secret content')).toBeNull();
  });

  it('renders the protected content when the permission is granted', () => {
    mockedUseAuth.mockReturnValue(authValue({ status: 'authenticated', hasPermission: () => true }));

    renderRoutes('/protected');

    expect(screen.getByText('Secret content')).toBeInTheDocument();
  });

  it('renders routes without a permission requirement for any authenticated user', () => {
    mockedUseAuth.mockReturnValue(authValue({ status: 'authenticated', hasPermission: () => false }));

    renderRoutes('/plain');

    expect(screen.getByText('Plain content')).toBeInTheDocument();
  });
});
