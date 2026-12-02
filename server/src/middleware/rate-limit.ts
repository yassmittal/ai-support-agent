import { type Options, rateLimit } from 'express-rate-limit';
import { AppError } from '../lib/app-error.js';

const FIFTEEN_MINUTES = 15 * 60 * 1000;
const ONE_HOUR = 60 * 60 * 1000;

const baseOptions: Partial<Options> = {
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (_req, _res, next) => {
    next(new AppError(429, 'TOO_MANY_REQUESTS', 'Too many attempts. Please try again later.'));
  },
};

export const createLoginLimiter = () =>
  rateLimit({
    ...baseOptions,
    windowMs: FIFTEEN_MINUTES,
    limit: 10,
    skipSuccessfulRequests: true,
  });

export const createSignupLimiter = () =>
  rateLimit({
    ...baseOptions,
    windowMs: ONE_HOUR,
    limit: 10,
  });
