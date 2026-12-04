import { createContext, type ReactNode, use, useCallback, useEffect, useMemo, useState } from 'react';

import { api, ApiRequestError, setAuthToken, setUnauthorizedHandler } from './api';
import { tokenStorage } from './token-storage';

import type { AuthResponse, User } from '@/shared/requests';

type AuthState = {
  /** True until the saved session has been checked. */
  loading: boolean;
  user: User | null;
  signIn(input: { email: string; password: string }): Promise<void>;
  signUp(input: { name: string; email: string; password: string; phone?: string }): Promise<void>;
  signOut(): Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<User | null>(null);

  const forget = useCallback(async () => {
    setAuthToken(null);
    setUser(null);
    await tokenStorage.clear();
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => void forget());
    let cancelled = false;
    (async () => {
      const token = await tokenStorage.get().catch(() => null);
      if (!token) return;
      setAuthToken(token);
      try {
        const { user: me } = await api.me();
        if (!cancelled) setUser(me);
      } catch (error) {
        // Keep the saved session when offline; drop it only when the server rejects it.
        if (error instanceof ApiRequestError && error.status === 401) await forget();
      }
    })().finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
      setUnauthorizedHandler(null);
    };
  }, [forget]);

  const accept = useCallback(async ({ token, user: next }: AuthResponse) => {
    setAuthToken(token);
    await tokenStorage.set(token);
    setUser(next);
  }, []);

  const value = useMemo<AuthState>(
    () => ({
      loading,
      user,
      signIn: async (input) => accept(await api.signIn(input)),
      signUp: async (input) => accept(await api.signUp(input)),
      signOut: async () => {
        await api.signOut().catch(() => undefined);
        await forget();
      },
    }),
    [loading, user, accept, forget],
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}

export function useAuth(): AuthState {
  const value = use(AuthContext);
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>.');
  return value;
}
