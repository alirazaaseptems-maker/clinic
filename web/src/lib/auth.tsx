"use client";

import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { api, getToken, setToken, type Role, type User } from "./api";

interface AuthState {
  user: User | null;
  loading: boolean;
  /** Any request that answers with a session: login, register, reset, password. */
  signIn: (path: string, body: unknown) => Promise<User>;
  setUser: (user: User) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthState | null>(null);

export const HOME_FOR_ROLE: Record<Role, string> = {
  patient: "/patient",
  reception: "/desk",
  doctor: "/doctor",
  owner: "/owner",
};

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (getToken()) {
        try {
          const me = await api<User>("/auth/me");
          if (!cancelled) setUser(me);
        } catch {
          setToken(null);
        }
      }
      if (!cancelled) setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // The server ended the session (password changed, account switched off): go back to sign in.
  useEffect(() => {
    const out = () => setUser(null);
    window.addEventListener("clinic:signed-out", out);
    return () => window.removeEventListener("clinic:signed-out", out);
  }, []);

  const signIn = useCallback(async (path: string, body: unknown) => {
    const res = await api<{ token: string; user: User }>(path, { method: "POST", body });
    setToken(res.token);
    setUser(res.user);
    return res.user;
  }, []);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
  }, []);

  return <AuthContext.Provider value={{ user, loading, signIn, setUser, logout }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}

/** Where to go after signing in: the patient page they were heading for, or their own home. */
export function afterSignIn(role: Role): string {
  const next = new URLSearchParams(window.location.search).get("next") ?? "";
  return role === "patient" && next.startsWith("/patient/") ? next : HOME_FOR_ROLE[role];
}

/** Sends people who aren't signed in, or have the wrong role, to the right place. */
export function useRequireRole(roles: Role[]) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const allowed = !!user && roles.includes(user.role);
  useEffect(() => {
    if (loading) return;
    if (!user) router.replace(roles.includes("patient") && window.location.pathname.startsWith("/patient/") ? `/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}` : "/login");
    else if (!roles.includes(user.role)) router.replace(HOME_FOR_ROLE[user.role]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, user, router]);
  return { user, ready: !loading && allowed };
}
