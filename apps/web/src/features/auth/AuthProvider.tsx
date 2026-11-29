'use client';

import type { LoginInput, RegisterInput } from '@sharethings/shared';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { api, refreshSession, setAccessToken } from '@/lib/api';
import type { Me, Session, TelegramWidgetUser } from './types';

type Status = 'loading' | 'authenticated' | 'anonymous';

type AuthContextValue = {
  status: Status;
  user: Me | null;
  register: (input: RegisterInput) => Promise<Me>;
  login: (input: LoginInput) => Promise<Me>;
  loginGoogle: (credential: string) => Promise<Me>;
  loginTelegram: (data: TelegramWidgetUser | { initData: string }) => Promise<Me>;
  logout: () => Promise<void>;
  /** Обновить данные после правки профиля или способов входа. */
  setUser: (user: Me | null) => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>('loading');
  const [user, setUserState] = useState<Me | null>(null);

  const setUser = useCallback((u: Me | null) => {
    setUserState(u);
    setStatus(u ? 'authenticated' : 'anonymous');
  }, []);

  // При открытии сайта восстанавливаем сессию по refresh-cookie.
  useEffect(() => {
    let alive = true;
    refreshSession()
      .then((token) => (token ? api<Me>('/auth/me') : null))
      .catch(() => null)
      .then((me) => {
        if (alive) setUser(me);
      });
    return () => {
      alive = false;
    };
  }, [setUser]);

  const start = useCallback(
    async (path: string, body: unknown) => {
      const s = await api<Session>(path, { method: 'POST', body });
      setAccessToken(s.accessToken);
      setUser(s.user);
      return s.user;
    },
    [setUser],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      setUser,
      register: (input) => start('/auth/register', input),
      login: (input) => start('/auth/login', input),
      loginGoogle: (credential) => start('/auth/google', { credential }),
      loginTelegram: (data) => start('/auth/telegram', data),
      logout: async () => {
        await api('/auth/logout', { method: 'POST' }).catch(() => undefined);
        setAccessToken(null);
        setUser(null);
      },
    }),
    [status, user, setUser, start],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth вне AuthProvider');
  return ctx;
}
