import axios, { AxiosError } from 'axios';

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;
  readonly requestId?: string;

  constructor(
    status: number,
    code: string,
    message: string,
    details?: unknown,
    requestId?: string,
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
    this.requestId = requestId;
  }
}

interface ErrorBody {
  error?: { code?: string; message?: string; details?: unknown; requestId?: string };
}

export const api = axios.create({
  baseURL: '/api',
  withCredentials: true,
  timeout: 100_000,
  headers: { 'Content-Type': 'application/json' },
});

let onUnauthorized: (() => void) | undefined;

export function setUnauthorizedHandler(handler: (() => void) | undefined): void {
  onUnauthorized = handler;
}

// A 401 from these means "wrong credentials" or "not signed in yet", not "session expired".
const AUTH_PROBES = ['/auth/login', '/auth/signup', '/auth/me'];

api.interceptors.response.use(undefined, (err: unknown) => {
  const apiError = toApiError(err);
  const url = err instanceof AxiosError ? (err.config?.url ?? '') : '';
  if (apiError.status === 401 && !AUTH_PROBES.includes(url)) onUnauthorized?.();
  return Promise.reject(apiError);
});

export function toApiError(err: unknown): ApiError {
  if (err instanceof ApiError) return err;

  if (err instanceof AxiosError) {
    const body = err.response?.data as ErrorBody | undefined;
    if (err.response && body?.error) {
      const { code = 'UNKNOWN', message = 'Something went wrong', details, requestId } = body.error;
      return new ApiError(err.response.status, code, message, details, requestId);
    }
    if (err.response) {
      return new ApiError(
        err.response.status,
        'HTTP_ERROR',
        'Something went wrong. Please try again.',
      );
    }
    if (err.code === AxiosError.ECONNABORTED || err.code === AxiosError.ETIMEDOUT) {
      return new ApiError(0, 'TIMEOUT', 'The server took too long to respond. Please try again.');
    }
    return new ApiError(0, 'NETWORK_ERROR', 'Can’t reach the server. Check your connection.');
  }

  return new ApiError(0, 'UNKNOWN', 'Something went wrong. Please try again.');
}
