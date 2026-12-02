import { api } from './client';
import type { User } from './types';

export interface SignupInput {
  name: string;
  email: string;
  password: string;
}

export type LoginInput = Omit<SignupInput, 'name'>;

export async function signup(input: SignupInput): Promise<User> {
  const { data } = await api.post<{ user: User }>('/auth/signup', input);
  return data.user;
}

export async function login(input: LoginInput): Promise<User> {
  const { data } = await api.post<{ user: User }>('/auth/login', input);
  return data.user;
}

export async function logout(): Promise<void> {
  await api.post('/auth/logout');
}

export async function getCurrentUser(): Promise<User> {
  const { data } = await api.get<{ user: User }>('/auth/me');
  return data.user;
}
