import { createHash, timingSafeEqual } from 'node:crypto';
import type { RequestHandler } from 'express';
import { AppError } from '../lib/app-error.js';

const ORIGIN_SECRET_HEADER = 'x-origin-secret';

const digest = (value: string) => createHash('sha256').update(value).digest();

export function requireOriginSecret(secret: string | undefined): RequestHandler {
  if (!secret) return (_req, _res, next) => next();

  const expected = digest(secret);
  return (req, _res, next) => {
    const provided = req.get(ORIGIN_SECRET_HEADER);
    if (provided === undefined || !timingSafeEqual(digest(provided), expected)) {
      throw AppError.forbidden();
    }
    next();
  };
}
