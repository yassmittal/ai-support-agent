import { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, api, setUnauthorizedHandler } from './client';

function respondWith(status: number, data: unknown) {
  api.defaults.adapter = (config: InternalAxiosRequestConfig) =>
    Promise.reject(
      new AxiosError('failed', String(status), config, null, {
        status,
        statusText: '',
        headers: {},
        config,
        data,
      }),
    );
}

afterEach(() => setUnauthorizedHandler(undefined));

describe('api client', () => {
  it('turns the server error shape into an ApiError', async () => {
    respondWith(502, {
      error: {
        code: 'AI_UNAVAILABLE',
        message: 'Try again',
        details: { conversationId: 'c1' },
        requestId: 'r1',
      },
    });

    const error = await api.post('/chat/send').catch((err: unknown) => err);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 502,
      code: 'AI_UNAVAILABLE',
      message: 'Try again',
      details: { conversationId: 'c1' },
      requestId: 'r1',
    });
  });

  it('reports a network failure as NETWORK_ERROR', async () => {
    api.defaults.adapter = (config) =>
      Promise.reject(new AxiosError('Network Error', 'ERR_NETWORK', config));

    await expect(api.get('/chat/history')).rejects.toMatchObject({
      status: 0,
      code: 'NETWORK_ERROR',
    });
  });

  it('signals an expired session on a 401 from a protected endpoint', async () => {
    const onUnauthorized = vi.fn();
    setUnauthorizedHandler(onUnauthorized);
    respondWith(401, { error: { code: 'UNAUTHORIZED', message: 'Authentication required' } });

    await api.get('/chat/history').catch(() => undefined);

    expect(onUnauthorized).toHaveBeenCalledOnce();
  });

  it.each(['/auth/login', '/auth/me'])(
    'does not treat a 401 from %s as an expired session',
    async (url) => {
      const onUnauthorized = vi.fn();
      setUnauthorizedHandler(onUnauthorized);
      respondWith(401, {
        error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' },
      });

      await api.post(url).catch(() => undefined);

      expect(onUnauthorized).not.toHaveBeenCalled();
    },
  );
});
