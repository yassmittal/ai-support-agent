import bcrypt from 'bcrypt';
import { env } from '../config/env.js';

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, env.BCRYPT_SALT_ROUNDS);
}

export function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

let dummyHash: Promise<string> | undefined;

// Compared against when the email doesn't exist, so "unknown email" and
// "wrong password" take the same time and can't be told apart.
export function getDummyHash(): Promise<string> {
  dummyHash ??= hashPassword('dummy-password-for-timing-safety');
  return dummyHash;
}
