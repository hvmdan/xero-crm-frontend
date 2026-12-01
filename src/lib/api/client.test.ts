import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  apiGet,
  apiPost,
  apiRequest,
  clearTokens,
  getAccessToken,
  getRefreshToken,
  onUnauthorized,
  setTokens,
  toMessage,
} from '@/lib/api/client';
import { ApiError, type ApiFailure } from '@/lib/api/types';

function response(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
    blob: async () => new Blob(),
  } as unknown as Response;
}

function ok<T>(data: T, meta?: unknown) {
  return { success: true, data, meta, timestamp: new Date().toISOString(), path: '/x' };
}

function fail(statusCode: number, message: string | string[]): ApiFailure {
  return {
    success: false,
    statusCode,
    message,
    error: 'Error',
    path: '/x',
    timestamp: new Date().toISOString(),
  };
}

beforeEach(() => {
  clearTokens();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('token storage', () => {
  it('keeps tokens in memory only and never writes them to web storage', () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem');

    setTokens('access-1', 'refresh-1');

    expect(getAccessToken()).toBe('access-1');
    expect(getRefreshToken()).toBe('refresh-1');
    expect(setItem).not.toHaveBeenCalled();
  });

  it('clears the in-memory tokens', () => {
    setTokens('access-1', 'refresh-1');
    clearTokens();
    expect(getAccessToken()).toBeNull();
    expect(getRefreshToken()).toBeNull();
  });
});

describe('apiRequest', () => {
  it('serializes query parameters and drops empty values', async () => {
    const fetchMock = vi.fn().mockResolvedValue(response(ok({ ok: true })));
    vi.stubGlobal('fetch', fetchMock);

    await apiGet('/leads', { page: 2, limit: 10, search: '', sortOrder: undefined, active: false });

    const query = new URL(String(fetchMock.mock.calls[0][0])).searchParams;
    expect(query.get('page')).toBe('2');
    expect(query.get('limit')).toBe('10');
    expect(query.get('active')).toBe('false');
    expect(query.has('search')).toBe(false);
    expect(query.has('sortOrder')).toBe(false);
  });

  it('attaches the bearer token and JSON content type', async () => {
    setTokens('tok-1', 'ref-1');
    const fetchMock = vi.fn().mockResolvedValue(response(ok({ id: 1 })));
    vi.stubGlobal('fetch', fetchMock);

    await apiPost('/leads', { name: 'Ada' });

    const init = fetchMock.mock.calls[0][1] as RequestInit;
    const headers = init.headers as Headers;
    expect(init.method).toBe('POST');
    expect(headers.get('Authorization')).toBe('Bearer tok-1');
    expect(headers.get('Content-Type')).toBe('application/json');
    expect(init.body).toBe(JSON.stringify({ name: 'Ada' }));
  });

  it('omits the authorization header when skipAuth is set', async () => {
    setTokens('tok-1', 'ref-1');
    const fetchMock = vi.fn().mockResolvedValue(response(ok({})));
    vi.stubGlobal('fetch', fetchMock);

    await apiRequest('/auth/login', { method: 'POST', json: {}, skipAuth: true });

    const headers = fetchMock.mock.calls[0][1].headers as Headers;
    expect(headers.get('Authorization')).toBeNull();
  });

  it('returns data and pagination meta from a successful response', async () => {
    const meta = { total: 2, page: 1, limit: 10, totalPages: 1, hasNext: false, hasPrevious: false };
    const fetchMock = vi
      .fn()
      .mockResolvedValue(response({ success: true, data: [1, 2], meta, timestamp: '', path: '/x' }));
    vi.stubGlobal('fetch', fetchMock);

    const result = await apiGet<number[]>('/leads');
    expect(result.data).toEqual([1, 2]);
    expect(result.meta).toEqual(meta);
  });

  it('throws an ApiError carrying the server status for non-2xx responses', async () => {
    const fetchMock = vi.fn().mockResolvedValue(response(fail(403, 'Forbidden'), 403));
    vi.stubGlobal('fetch', fetchMock);

    await expect(apiGet('/leads')).rejects.toMatchObject({ statusCode: 403, error: 'Error' });
  });

  it('joins array validation messages into one error message', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(response(fail(400, ['email must be valid', 'name is required']), 400));
    vi.stubGlobal('fetch', fetchMock);

    await expect(apiGet('/leads')).rejects.toThrow('email must be valid, name is required');
  });

  it('treats a success:false body as a failure even with a 200 status', async () => {
    const fetchMock = vi.fn().mockResolvedValue(response(fail(400, 'Bad request'), 200));
    vi.stubGlobal('fetch', fetchMock);

    await expect(apiGet('/leads')).rejects.toBeInstanceOf(ApiError);
  });

  it('throws a ParseError ApiError when the body is not valid JSON', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => {
        throw new SyntaxError('Unexpected token');
      },
    } as unknown as Response);
    vi.stubGlobal('fetch', fetchMock);

    await expect(apiGet('/leads')).rejects.toMatchObject({
      name: 'ApiError',
      error: 'ParseError',
      statusCode: 200,
    });
  });
});

describe('401 handling', () => {
  it('refreshes once on 401 and retries with the new token', async () => {
    setTokens('stale-access', 'refresh-1');
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(response(fail(401, 'expired'), 401))
      .mockResolvedValueOnce(response(ok({ accessToken: 'new-access', refreshToken: 'refresh-2' })))
      .mockResolvedValueOnce(response(ok({ id: 42 })));
    vi.stubGlobal('fetch', fetchMock);

    const result = await apiGet<{ id: number }>('/deals/42');

    expect(result.data).toEqual({ id: 42 });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(String(fetchMock.mock.calls[1][0])).toContain('/auth/refresh');
    const retryHeaders = fetchMock.mock.calls[2][1].headers as Headers;
    expect(retryHeaders.get('Authorization')).toBe('Bearer new-access');
    expect(getAccessToken()).toBe('new-access');
    expect(getRefreshToken()).toBe('refresh-2');
  });

  it('clears tokens and notifies the handler when the refresh fails', async () => {
    setTokens('stale-access', 'refresh-1');
    const handler = vi.fn();
    const unsubscribe = onUnauthorized(handler);
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(response(fail(401, 'expired'), 401))
      .mockResolvedValueOnce(response(fail(401, 'invalid refresh'), 401));
    vi.stubGlobal('fetch', fetchMock);

    await expect(apiGet('/deals/42')).rejects.toBeInstanceOf(ApiError);

    expect(handler).toHaveBeenCalledTimes(1);
    expect(getAccessToken()).toBeNull();
    expect(getRefreshToken()).toBeNull();
    unsubscribe();
  });

  it('does not attempt a refresh when no refresh token is stored', async () => {
    const fetchMock = vi.fn().mockResolvedValue(response(fail(401, 'expired'), 401));
    vi.stubGlobal('fetch', fetchMock);

    await expect(apiGet('/deals/42')).rejects.toBeInstanceOf(ApiError);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0][0])).not.toContain('/auth/refresh');
  });

  it('does not remove a newer handler via a stale unsubscribe', async () => {
    setTokens('stale-access', 'refresh-1');
    const first = vi.fn();
    const second = vi.fn();
    const offFirst = onUnauthorized(first);
    const offSecond = onUnauthorized(second);
    offFirst();

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(response(fail(401, 'expired'), 401))
      .mockResolvedValueOnce(response(fail(401, 'refresh failed'), 401));
    vi.stubGlobal('fetch', fetchMock);

    await expect(apiGet('/x')).rejects.toBeInstanceOf(ApiError);

    expect(second).toHaveBeenCalledTimes(1);
    expect(first).not.toHaveBeenCalled();
    offSecond();
  });
});

describe('toMessage', () => {
  it('returns the message from an ApiError', () => {
    expect(toMessage(new ApiError(fail(404, 'Not found')))).toBe('Not found');
  });

  it('joins array messages from an ApiError', () => {
    expect(toMessage(new ApiError(fail(400, ['a', 'b'])))).toBe('a, b');
  });

  it('returns the message of a plain Error', () => {
    expect(toMessage(new Error('boom'))).toBe('boom');
  });

  it('falls back to a generic message for non-Error values', () => {
    expect(toMessage(null)).toBe('Something went wrong.');
  });
});
