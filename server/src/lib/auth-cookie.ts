import type { CookieOptions, Response } from 'express';
import { cookieSecure, env } from '../config/env.js';

// The __Host- prefix makes browsers reject the cookie unless it is Secure,
// host-only and Path=/, so it can't be overwritten from a subdomain.
export const AUTH_COOKIE_NAME = cookieSecure ? '__Host-auth_token' : 'auth_token';

const baseOptions: CookieOptions = {
  httpOnly: true,
  secure: cookieSecure,
  sameSite: 'strict',
  path: '/',
};

export function setAuthCookie(res: Response, token: string): void {
  res.cookie(AUTH_COOKIE_NAME, token, { ...baseOptions, maxAge: env.JWT_TTL_SECONDS * 1000 });
}

export function clearAuthCookie(res: Response): void {
  res.clearCookie(AUTH_COOKIE_NAME, baseOptions);
}
