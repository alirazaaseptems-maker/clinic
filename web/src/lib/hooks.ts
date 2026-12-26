"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "./api";

/** Loads a path, reloads it every few seconds while the tab is visible, and keeps the last good data if a reload fails. */
export function useLive<T>(path: string | null, seconds = 15) {
  const [state, setState] = useState<{ path: string; data: T | null; error: string | null } | null>(null);
  const reload = useCallback(async () => {
    if (!path) return;
    try {
      const data = await api<T>(path);
      setState({ path, data, error: null });
    } catch (e) {
      setState((s) => ({ path, data: s?.path === path ? s.data : null, error: (e as Error).message }));
    }
  }, [path]);
  useEffect(() => {
     
    reload();
    if (!seconds) return;
    const t = setInterval(() => { if (!document.hidden) reload(); }, seconds * 1000);
    const back = () => { if (!document.hidden) reload(); };
    document.addEventListener("visibilitychange", back);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", back);
    };
  }, [reload, seconds]);
  const mine = state?.path === path ? state : null;
  return { data: mine?.data ?? null, error: mine?.error ?? null, reload };
}
