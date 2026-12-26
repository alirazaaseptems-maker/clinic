import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { api } from './api';

/** Loads a path, keeps it fresh while the app is open, and keeps the last good data if a reload fails. */
export function useLive<T>(path: string, seconds = 15) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const alive = useRef(true);
  const reload = useCallback(async () => {
    try {
      const d = await api<T>(path);
      if (!alive.current) return;
      setData(d);
      setError(null);
    } catch (e) {
      if (alive.current) setError((e as Error).message);
    }
  }, [path]);
  useEffect(() => {
    alive.current = true;
    reload();
    const timer = seconds ? setInterval(() => { if (AppState.currentState === 'active') reload(); }, seconds * 1000) : undefined;
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') reload(); });
    return () => {
      alive.current = false;
      if (timer) clearInterval(timer);
      sub.remove();
    };
  }, [reload, seconds]);
  return { data, error, reload };
}
