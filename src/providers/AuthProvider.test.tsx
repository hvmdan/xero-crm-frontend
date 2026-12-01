import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AuthProvider, useAuth } from '@/providers/AuthProvider';
import { authApi } from '@/lib/api/auth';
import { clearTokens, getAccessToken, setTokens } from '@/lib/api/client';
import type { AuthResult, AuthUser } from '@/lib/api/types';

vi.mock('@/lib/api/auth', () => ({
  authApi: {
    login: vi.fn(),
    register: vi.fn(),
    profile: vi.fn(),
    logout: vi.fn(),
  },
}));

const mockedAuth = vi.mocked(authApi);

function makeUser(partial: Partial<AuthUser> = {}): AuthUser {
  return {
    id: 'u1',
    tenantId: 't1',
    email: 'user@example.com',
    firstName: 'Jane',
    lastName: 'Doe',
    status: 'ACTIVE',
    roles: [],
    permissions: [],
    ...partial,
  };
}

function makeAuthResult(user: AuthUser): AuthResult {
  return {
    user,
    accessToken: 'acc',
    refreshToken: 'ref',
    tokenType: 'Bearer',
    expiresIn: 3600,
    emailVerified: true,
  };
}

function Consumer({ permissions = [] as string[] }: { permissions?: string[] }) {
  const auth = useAuth();
  return (
    <div>
      <span data-testid="status">{auth.status}</span>
      <span data-testid="user">{auth.user?.email ?? 'none'}</span>
      <span data-testid="role">{String(auth.hasRole('ADMIN'))}</span>
      {permissions.map((permission) => (
        <span key={permission} data-testid={`perm:${permission}`}>
          {String(auth.hasPermission(permission))}
        </span>
      ))}
    </div>
  );
}

function LoginTrigger({ onError }: { onError?: (error: unknown) => void } = {}) {
  const auth = useAuth();
  return (
    <button
      type="button"
      onClick={() => {
        void auth.login({ email: 'x@y.co', password: 'secret' }).catch(onError ?? (() => {}));
      }}
    >
      Sign in
    </button>
  );
}

function LogoutTrigger() {
  const auth = useAuth();
  return (
    <button type="button" onClick={() => void auth.logout()}>
      Sign out
    </button>
  );
}

async function renderWithUser(user: AuthUser, permissions: string[] = []) {
  setTokens('acc', 'ref');
  mockedAuth.profile.mockResolvedValue({ data: user });
  render(
    <AuthProvider>
      <Consumer permissions={permissions} />
    </AuthProvider>,
  );
  await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('authenticated'));
}

beforeEach(() => {
  clearTokens();
  mockedAuth.login.mockReset();
  mockedAuth.register.mockReset();
  mockedAuth.profile.mockReset();
  mockedAuth.logout.mockReset();
});

describe('AuthProvider session restoration', () => {
  it('resolves to unauthenticated without loading a profile when no token is present', async () => {
    render(
      <AuthProvider>
        <Consumer />
      </AuthProvider>,
    );

    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('unauthenticated'));
    expect(mockedAuth.profile).not.toHaveBeenCalled();
  });

  it('restores an existing session from the access token', async () => {
    setTokens('acc', 'ref');
    mockedAuth.profile.mockResolvedValue({ data: makeUser({ email: 'restored@example.com' }) });

    render(
      <AuthProvider>
        <Consumer />
      </AuthProvider>,
    );

    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('authenticated'));
    expect(screen.getByTestId('user')).toHaveTextContent('restored@example.com');
    expect(mockedAuth.profile).toHaveBeenCalledTimes(1);
  });

  it('clears tokens and stays unauthenticated when restoration fails', async () => {
    setTokens('acc', 'ref');
    mockedAuth.profile.mockRejectedValue(new Error('expired'));

    render(
      <AuthProvider>
        <Consumer />
      </AuthProvider>,
    );

    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('unauthenticated'));
    expect(getAccessToken()).toBeNull();
  });
});

describe('AuthProvider permission resolution', () => {
  it('grants every permission to administrator roles', async () => {
    await renderWithUser(makeUser({ roles: ['ADMIN'] }), ['anything:go']);
    expect(screen.getByTestId('perm:anything:go')).toHaveTextContent('true');
  });

  it('grants every permission to SUPER_ADMIN', async () => {
    await renderWithUser(makeUser({ roles: ['SUPER_ADMIN'] }), ['x:y']);
    expect(screen.getByTestId('perm:x:y')).toHaveTextContent('true');
  });

  it('honours the global wildcard permissions', async () => {
    await renderWithUser(makeUser({ permissions: ['*'] }), ['a:b']);
    expect(screen.getByTestId('perm:a:b')).toHaveTextContent('true');
  });

  it('honours the *:* wildcard', async () => {
    await renderWithUser(makeUser({ permissions: ['*:*'] }), ['a:b']);
    expect(screen.getByTestId('perm:a:b')).toHaveTextContent('true');
  });

  it('matches exact permissions only', async () => {
    await renderWithUser(makeUser({ permissions: ['leads:read'] }), [
      'leads:read',
      'leads:delete',
      'deals:read',
    ]);
    expect(screen.getByTestId('perm:leads:read')).toHaveTextContent('true');
    expect(screen.getByTestId('perm:leads:delete')).toHaveTextContent('false');
    expect(screen.getByTestId('perm:deals:read')).toHaveTextContent('false');
  });

  it('matches a resource wildcard for the requested resource', async () => {
    await renderWithUser(makeUser({ permissions: ['leads:*'] }), [
      'leads:read',
      'leads:delete',
      'deals:read',
    ]);
    expect(screen.getByTestId('perm:leads:read')).toHaveTextContent('true');
    expect(screen.getByTestId('perm:leads:delete')).toHaveTextContent('true');
    expect(screen.getByTestId('perm:deals:read')).toHaveTextContent('false');
  });

  it('reports role membership', async () => {
    await renderWithUser(makeUser({ roles: ['ADMIN'] }));
    expect(screen.getByTestId('role')).toHaveTextContent('true');
  });

  it('reports missing role membership as false', async () => {
    await renderWithUser(makeUser({ roles: ['SALES'] }));
    expect(screen.getByTestId('role')).toHaveTextContent('false');
  });
});

describe('AuthProvider login and logout', () => {
  it('establishes a session on login', async () => {
    const user = makeUser({ email: 'login@example.com' });
    mockedAuth.login.mockResolvedValue({ data: makeAuthResult(user) });
    mockedAuth.profile.mockResolvedValue({ data: user });

    render(
      <AuthProvider>
        <LoginTrigger />
        <Consumer />
      </AuthProvider>,
    );
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('unauthenticated'));

    await userEvent.setup().click(screen.getByRole('button', { name: 'Sign in' }));

    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('authenticated'));
    expect(mockedAuth.login).toHaveBeenCalledWith({ email: 'x@y.co', password: 'secret' });
    expect(getAccessToken()).toBe('acc');
  });

  it('clears the session when the profile cannot be loaded after login', async () => {
    const onError = vi.fn();
    mockedAuth.login.mockResolvedValue({ data: makeAuthResult(makeUser()) });
    mockedAuth.profile.mockRejectedValue(new Error('profile unavailable'));

    render(
      <AuthProvider>
        <LoginTrigger onError={onError} />
        <Consumer />
      </AuthProvider>,
    );
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('unauthenticated'));

    await userEvent.setup().click(screen.getByRole('button', { name: 'Sign in' }));

    await waitFor(() => expect(onError).toHaveBeenCalled());
    expect(getAccessToken()).toBeNull();
    expect(screen.getByTestId('status')).toHaveTextContent('unauthenticated');
  });

  it('signs out, calls the API and clears the session', async () => {
    setTokens('acc', 'ref');
    mockedAuth.profile.mockResolvedValue({ data: makeUser() });
    mockedAuth.logout.mockResolvedValue({ data: { loggedOut: true } });

    render(
      <AuthProvider>
        <LogoutTrigger />
        <Consumer />
      </AuthProvider>,
    );
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('authenticated'));

    await userEvent.setup().click(screen.getByRole('button', { name: 'Sign out' }));

    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('unauthenticated'));
    expect(mockedAuth.logout).toHaveBeenCalledTimes(1);
    expect(getAccessToken()).toBeNull();
  });
});
