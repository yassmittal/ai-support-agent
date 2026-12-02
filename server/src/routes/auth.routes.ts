import { Router } from 'express';
import * as authController from '../controllers/auth.controller.js';
import { createLoginLimiter, createSignupLimiter } from '../middleware/rate-limit.js';
import { requireAuth } from '../middleware/require-auth.js';
import { validateBody } from '../middleware/validate.js';
import { loginSchema, signupSchema } from '../schemas/auth.schemas.js';

export function createAuthRouter() {
  const router = Router();

  router.post('/signup', createSignupLimiter(), validateBody(signupSchema), authController.signup);
  router.post('/login', createLoginLimiter(), validateBody(loginSchema), authController.login);
  router.post('/logout', authController.logout);
  router.get('/me', requireAuth, authController.me);

  return router;
}
