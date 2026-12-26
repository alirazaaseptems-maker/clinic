import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { api, loadToken, saveToken, type User } from './api';

interface AuthState {
  user: User | null;
  loading: boolean;
  login: (phone: string, password: string) => Promise<void>;
  register: (name: string, phone: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const Ctx = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        if (await loadToken()) setUser(await api<User>('/auth/me'));
      } catch {
        await saveToken(null);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const finish = async (res: { token: string; user: User }) => {
    if (res.user.role !== 'patient') throw new Error('This app is for patients. Staff, please use the clinic website.');
    await saveToken(res.token);
    setUser(res.user);
  };

  const login = useCallback(async (phone: string, password: string) => {
    await finish(await api('/auth/login', { method: 'POST', body: { phone, password } }));
  }, []);

  const register = useCallback(async (name: string, phone: string, password: string) => {
    await finish(await api('/auth/register', { method: 'POST', body: { name, phone, password } }));
  }, []);

  const logout = useCallback(async () => {
    await saveToken(null);
    setUser(null);
  }, []);

  return <Ctx.Provider value={{ user, loading, login, register, logout }}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useAuth outside AuthProvider');
  return c;
}
