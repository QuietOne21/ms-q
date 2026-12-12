import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { apiFetch, setToken, getToken } from './api.js';

function mockResponse(status, body) {
  return { ok: status >= 200 && status < 300, status, json: async () => body };
}

describe('apiFetch', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.unstubAllGlobals());

  it('sends the saved token as a Bearer header', async () => {
    setToken('abc123');
    const fetchMock = vi.fn().mockResolvedValue(mockResponse(200, { status: 'ok' }));
    vi.stubGlobal('fetch', fetchMock);

    await apiFetch('/health');

    const [, options] = fetchMock.mock.calls[0];
    expect(options.headers.Authorization).toBe('Bearer abc123');
  });

  it('sends no Authorization header when logged out', async () => {
    const fetchMock = vi.fn().mockResolvedValue(mockResponse(200, {}));
    vi.stubGlobal('fetch', fetchMock);

    await apiFetch('/health');

    const [, options] = fetchMock.mock.calls[0];
    expect(options.headers.Authorization).toBeUndefined();
  });

  it('throws an ApiError carrying the status and the backend message', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(mockResponse(402, { detail: 'Payment declined' })));

    await expect(apiFetch('/payments/', { method: 'POST', body: {} })).rejects.toMatchObject({
      status: 402,
    });
    await expect(apiFetch('/payments/', { method: 'POST', body: {} })).rejects.toThrow(
      /Payment declined/
    );
  });

  it('clears an expired token on a 401', async () => {
    setToken('old');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(mockResponse(401, { detail: 'Invalid token' })));

    await expect(apiFetch('/auth/me')).rejects.toMatchObject({ status: 401 });
    expect(getToken()).toBeNull();
  });
});