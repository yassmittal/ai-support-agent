import { mongo } from 'mongoose';
import { AppError } from '../lib/app-error.js';
import { getDummyHash, hashPassword, verifyPassword } from '../lib/password.js';
import { type PublicUser, User, toPublicUser } from '../models/user.model.js';
import type { LoginInput, SignupInput } from '../schemas/auth.schemas.js';

const DUPLICATE_KEY_ERROR = 11000;

const emailTaken = () => AppError.conflict('An account with this email already exists');

export async function signup({ name, email, password }: SignupInput): Promise<PublicUser> {
  if (await User.exists({ email })) throw emailTaken();

  const passwordHash = await hashPassword(password);

  try {
    const user = await User.create({ name, email, passwordHash });
    return toPublicUser(user);
  } catch (err) {
    // Two concurrent signups can both pass the check above; the unique index decides.
    if (err instanceof mongo.MongoServerError && err.code === DUPLICATE_KEY_ERROR) {
      throw emailTaken();
    }
    throw err;
  }
}

export async function login({ email, password }: LoginInput): Promise<PublicUser> {
  const user = await User.findOne({ email }).select('+passwordHash');
  const passwordMatches = await verifyPassword(
    password,
    user?.passwordHash ?? (await getDummyHash()),
  );

  if (!user || !passwordMatches) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }
  return toPublicUser(user);
}

export async function getUserById(userId: string): Promise<PublicUser | null> {
  const user = await User.findById(userId);
  return user ? toPublicUser(user) : null;
}
