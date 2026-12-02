import { type ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useCustomFields } from '@/components/custom-fields/useCustomFields';
import { useAuth } from '@/providers/AuthProvider';
import { customFieldsApi, type CustomFieldRecord } from '@/lib/api/administration';

vi.mock('@/providers/AuthProvider', () => ({ useAuth: vi.fn() }));
vi.mock('@/lib/api/administration', () => ({
  customFieldsApi: { list: vi.fn(), values: vi.fn(), setValues: vi.fn() },
}));

const mockedUseAuth = vi.mocked(useAuth);
const mockedApi = vi.mocked(customFieldsApi);

function field(partial: Partial<CustomFieldRecord>): CustomFieldRecord {
  return {
    id: 'f1',
    entity: 'LEAD',
    name: 'field',
    label: 'Field',
    type: 'TEXT',
    isRequired: false,
    isActive: true,
    options: null,
    position: 0,
    createdAt: '',
    updatedAt: '',
    ...partial,
  };
}

function authContext(permissions: string[]) {
  return {
    status: 'authenticated',
    user: null,
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
    refreshUser: vi.fn(),
    hasPermission: (permission: string) => permissions.includes(permission),
    hasRole: () => true,
  } as unknown as ReturnType<typeof useAuth>;
}

function wrapper() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('useCustomFields', () => {
  it('does not load definitions while the form is closed', () => {
    mockedUseAuth.mockReturnValue(authContext(['settings:read']));

    const { result } = renderHook(() => useCustomFields({ entity: 'LEAD', open: false }), { wrapper: wrapper() });

    expect(mockedApi.list).not.toHaveBeenCalled();
    expect(mockedApi.values).not.toHaveBeenCalled();
    expect(result.current.canRead).toBe(true);
  });

  it('does not load definitions without read permission', () => {
    mockedUseAuth.mockReturnValue(authContext([]));

    const { result } = renderHook(() => useCustomFields({ entity: 'LEAD', open: true }), { wrapper: wrapper() });

    expect(mockedApi.list).not.toHaveBeenCalled();
    expect(result.current.canRead).toBe(false);
  });

  it('loads only active definitions and prefills defaults into the draft', async () => {
    mockedUseAuth.mockReturnValue(authContext(['settings:read']));
    const a = field({ id: 'a', label: 'Greeting', defaultValue: 'hi' });
    const b = field({ id: 'b', type: 'TEXTAREA' });
    const hidden = field({ id: 'hidden', isActive: false });
    mockedApi.list.mockResolvedValue({ data: [a, b, hidden] } as never);

    const { result } = renderHook(() => useCustomFields({ entity: 'LEAD', open: true }), { wrapper: wrapper() });

    await waitFor(() => expect(result.current.fields).toHaveLength(2));
    expect(result.current.fields.map((item) => item.id)).toEqual(['a', 'b']);
    expect(result.current.draft.a).toBe('hi');
    expect(result.current.draft.b).toBe('');
    expect(result.current.draft).not.toHaveProperty('hidden');
  });

  it('prefills the draft from stored values for an existing record', async () => {
    mockedUseAuth.mockReturnValue(authContext(['settings:read']));
    const a = field({ id: 'a' });
    mockedApi.list.mockResolvedValue({ data: [a] } as never);
    mockedApi.values.mockResolvedValue({ data: [{ fieldId: 'a', value: 'stored' }] } as never);

    const { result } = renderHook(
      () => useCustomFields({ entity: 'LEAD', recordId: 'lead-1', open: true }),
      { wrapper: wrapper() },
    );

    await waitFor(() => expect(result.current.draft.a).toBe('stored'));
    expect(mockedApi.values).toHaveBeenCalledWith('LEAD', 'lead-1');
  });

  it('reports validation errors for required fields and clears them once corrected', async () => {
    mockedUseAuth.mockReturnValue(authContext(['settings:read']));
    const a = field({ id: 'a', label: 'Code', isRequired: true });
    mockedApi.list.mockResolvedValue({ data: [a] } as never);

    const { result } = renderHook(() => useCustomFields({ entity: 'LEAD', open: true }), { wrapper: wrapper() });
    await waitFor(() => expect(result.current.fields).toHaveLength(1));

    let valid = true;
    act(() => {
      valid = result.current.validate();
    });
    expect(valid).toBe(false);
    expect(result.current.errors.a).toBe('Code is required.');

    act(() => result.current.setField('a', 'ABC'));
    expect(result.current.errors.a).toBeUndefined();
    act(() => {
      valid = result.current.validate();
    });
    expect(valid).toBe(true);
  });

  it('converts draft values into the payload shape', async () => {
    mockedUseAuth.mockReturnValue(authContext(['settings:read']));
    const a = field({ id: 'a', type: 'NUMBER' });
    mockedApi.list.mockResolvedValue({ data: [a] } as never);

    const { result } = renderHook(() => useCustomFields({ entity: 'LEAD', open: true }), { wrapper: wrapper() });
    await waitFor(() => expect(result.current.fields).toHaveLength(1));

    act(() => result.current.setField('a', '3.5'));

    expect(result.current.payload()).toEqual([{ fieldId: 'a', value: 3.5 }]);
  });

  it('persists values when the user can write', async () => {
    mockedUseAuth.mockReturnValue(authContext(['settings:read']));
    const a = field({ id: 'a' });
    mockedApi.list.mockResolvedValue({ data: [a] } as never);
    mockedApi.setValues.mockResolvedValue({ data: [] } as never);

    const { result } = renderHook(
      () => useCustomFields({ entity: 'LEAD', open: true, canWrite: true }),
      { wrapper: wrapper() },
    );
    await waitFor(() => expect(result.current.fields).toHaveLength(1));
    act(() => result.current.setField('a', 'hello'));

    await act(async () => {
      await result.current.save('LEAD', 'lead-1');
    });

    expect(mockedApi.setValues).toHaveBeenCalledWith('LEAD', 'lead-1', [{ fieldId: 'a', value: 'hello' }]);
  });

  it('does not persist values without write permission', async () => {
    mockedUseAuth.mockReturnValue(authContext(['settings:read']));
    const a = field({ id: 'a' });
    mockedApi.list.mockResolvedValue({ data: [a] } as never);

    const { result } = renderHook(
      () => useCustomFields({ entity: 'LEAD', open: true, canWrite: false }),
      { wrapper: wrapper() },
    );
    await waitFor(() => expect(result.current.fields).toHaveLength(1));

    await act(async () => {
      await result.current.save('LEAD', 'lead-1');
    });

    expect(mockedApi.setValues).not.toHaveBeenCalled();
  });
});
