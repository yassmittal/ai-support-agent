import type { Request, Response } from 'express';
import { AppError } from '../lib/app-error.js';
import { clearAuthCookie, setAuthCookie } from '../lib/auth-cookie.js';
import { signAccessToken } from '../lib/jwt.js';
import { getAuth } from '../middleware/require-auth.js';
import type { LoginInput, SignupInput } from '../schemas/auth.schemas.js';
import * as authService from '../services/auth.service.js';

export async function signup(req: Request, res: Response): Promise<void> {
  const user = await authService.signup(req.body as SignupInput);
  setAuthCookie(res, await signAccessToken(user.id));
  req.log.info({ userId: user.id }, 'User signed up');
  res.status(201).json({ user });
}

export async function login(req: Request, res: Response): Promise<void> {
  const user = await authService.login(req.body as LoginInput);
  setAuthCookie(res, await signAccessToken(user.id));
  req.log.info({ userId: user.id }, 'User logged in');
  res.json({ user });
}

export function logout(_req: Request, res: Response): void {
  clearAuthCookie(res);
  res.status(204).end();
}

export async function me(req: Request, res: Response): Promise<void> {
  const user = await authService.getUserById(getAuth(req).userId);
  if (!user) {
    clearAuthCookie(res);
    throw AppError.unauthorized();
  }
  res.json({ user });
}
