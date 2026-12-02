import type { Request, RequestHandler } from 'express';
import { AppError } from '../lib/app-error.js';
import { AUTH_COOKIE_NAME } from '../lib/auth-cookie.js';
import { verifyAccessToken } from '../lib/jwt.js';

declare module 'express-serve-static-core' {
  interface Request {
    auth?: { userId: string };
  }
}

export const requireAuth: RequestHandler = async (req, _res, next) => {
  const cookies = req.cookies as Record<string, unknown> | undefined;
  const token = cookies?.[AUTH_COOKIE_NAME];
  const claims = typeof token === 'string' ? await verifyAccessToken(token) : null;

  if (!claims) throw AppError.unauthorized();

  req.auth = claims;
  next();
};

export function getAuth(req: Request): { userId: string } {
  if (!req.auth) throw AppError.unauthorized();
  return req.auth;
}
