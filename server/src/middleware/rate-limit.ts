import { type Options, rateLimit } from 'express-rate-limit';
import { AppError } from '../lib/app-error.js';
import { getAuth } from './require-auth.js';

const ONE_MINUTE = 60 * 1000;
const FIFTEEN_MINUTES = 15 * ONE_MINUTE;
const ONE_HOUR = 60 * ONE_MINUTE;

function baseOptions(message: string): Partial<Options> {
  return {
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, _res, next) => {
      next(new AppError(429, 'TOO_MANY_REQUESTS', message));
    },
  };
}

const TOO_MANY_ATTEMPTS = 'Too many attempts. Please try again later.';

export const createLoginLimiter = () =>
  rateLimit({
    ...baseOptions(TOO_MANY_ATTEMPTS),
    windowMs: FIFTEEN_MINUTES,
    limit: 10,
    skipSuccessfulRequests: true,
  });

export const createSignupLimiter = () =>
  rateLimit({
    ...baseOptions(TOO_MANY_ATTEMPTS),
    windowMs: ONE_HOUR,
    limit: 10,
  });

// Mounted after requireAuth: keyed by account, so users behind one NAT don't share a budget.
export const createChatLimiter = () =>
  rateLimit({
    ...baseOptions("You're sending messages too quickly. Please wait a moment."),
    windowMs: ONE_MINUTE,
    limit: 10,
    keyGenerator: (req) => getAuth(req).userId,
  });
