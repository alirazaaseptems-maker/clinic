import { t, useLang } from './lang';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { api, ApiError, loadToken, saveToken, whenSignedOut, type User } from './api';

interface AuthState {
  user: User | null;
  loading: boolean;
  /** Any request that answers with a session: login, register, reset, password. */
  signIn: (path: string, body: unknown) => Promise<void>;
  setUser: (user: User) => void;
  logout: () => Promise<void>;
}

const Ctx = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const { lang } = useLang();

  useEffect(() => whenSignedOut(() => setUser(null)), []);

  useEffect(() => {
    (async () => {
      try {
        if (await loadToken()) setUser(await api<User>('/auth/me'));
      } catch (e) {
        // Only sign out when the server says so. With no signal, keep the session for next time.
        if (e instanceof ApiError && e.status === 401) await saveToken(null);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  /** Messages from the clinic go out in the language this phone uses. */
  useEffect(() => {
    if (user && user.lang !== lang) api<User>('/auth/me', { method: 'PATCH', body: { lang } }).then(setUser).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, lang]);

  const signIn = useCallback(async (path: string, body: unknown) => {
    const res = await api<{ token: string; user: User }>(path, { method: 'POST', body });
    if (res.user.role !== 'patient') throw new Error(t('This app is for patients. Staff, please use the clinic website.'));
    await saveToken(res.token);
    setUser(res.user);
  }, []);

  const logout = useCallback(async () => {
    await saveToken(null);
    setUser(null);
  }, []);

  return <Ctx.Provider value={{ user, loading, signIn, setUser, logout }}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useAuth outside AuthProvider');
  return c;
}
