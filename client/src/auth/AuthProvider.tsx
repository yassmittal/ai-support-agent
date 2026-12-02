import { type ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import * as authApi from '../api/auth';
import { setUnauthorizedHandler } from '../api/client';
import type { User } from '../api/types';
import { AuthContext, type AuthContextValue, type AuthStatus } from './auth-context';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState<AuthStatus>('loading');

  const setSession = useCallback((next: User | null) => {
    setUser(next);
    setStatus(next ? 'authenticated' : 'anonymous');
  }, []);

  useEffect(() => {
    let cancelled = false;
    authApi
      .getCurrentUser()
      .then((me) => !cancelled && setSession(me))
      .catch(() => !cancelled && setSession(null));
    return () => {
      cancelled = true;
    };
  }, [setSession]);

  useEffect(() => {
    setUnauthorizedHandler(() => setSession(null));
    return () => setUnauthorizedHandler(undefined);
  }, [setSession]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      status,
      login: async (input) => setSession(await authApi.login(input)),
      signup: async (input) => setSession(await authApi.signup(input)),
      logout: async () => {
        try {
          await authApi.logout();
        } finally {
          setSession(null);
        }
      },
    }),
    [user, status, setSession],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
