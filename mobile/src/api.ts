import * as SecureStore from 'expo-secure-store';

export const API_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:4000/api';
export const CLINIC_NAME = process.env.EXPO_PUBLIC_CLINIC_NAME || 'Clinic';

export interface User {
  id: number;
  name: string;
  phone: string;
  role: 'patient' | 'reception' | 'doctor' | 'owner';
}

export interface Doctor {
  id: number;
  name: string;
  specialty: string;
  slotMinutes: number;
  room: string | null;
  feePkr: number | null;
  workingDays: number[];
}

export interface Slot {
  startAt: string;
  endAt: string;
}

export interface Day {
  date: string;
  free: number;
  working: boolean;
}

export interface Appointment {
  id: number;
  startAt: string;
  status: 'booked' | 'checked_in' | 'completed' | 'no_show' | 'cancelled';
  source: string;
  doctor: { id: number; name: string; specialty: string; room: string | null };
}

export interface WaitlistEntry {
  id: number;
  date: string;
  status: 'waiting' | 'offered' | 'booked' | 'declined' | 'expired' | 'removed';
  offeredStartAt: string | null;
  offerExpiresAt: string | null;
  doctor: { id: number; name: string; specialty: string };
}

export interface Notification {
  id: number;
  kind: string;
  message: string;
  read: boolean;
  sentAtLocal: string;
}

const TOKEN_KEY = 'clinic_token';
let token: string | null = null;

// The sign-in token is kept in the phone's secure storage. If that isn't
// available (e.g. in a web preview), it's kept in memory for the session.
export async function loadToken() {
  try {
    token = await SecureStore.getItemAsync(TOKEN_KEY);
  } catch {
    token = null;
  }
  return token;
}

export async function saveToken(t: string | null) {
  token = t;
  try {
    if (t) await SecureStore.setItemAsync(TOKEN_KEY, t);
    else await SecureStore.deleteItemAsync(TOKEN_KEY);
  } catch {
    // secure storage unavailable; keep the in-memory token only
  }
}

export async function api<T>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  let res: Response;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);
  try {
    res = await fetch(`${API_URL}${path}`, {
      method: options.method ?? 'GET',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
    });
  } catch {
    throw new Error(
      __DEV__
        ? `Can't reach the clinic server at ${API_URL}. Check that the API is running on your Mac and that this phone is on the same Wi-Fi.`
        : "Can't reach the clinic. Check your internet connection and try again.",
    );
  } finally {
    clearTimeout(timer);
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const raw = data?.message;
    throw new Error(Array.isArray(raw) ? raw.join('. ') : raw || `Something went wrong (${res.status})`);
  }
  return data as T;
}
