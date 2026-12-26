import { activeLang, t } from './lang';
import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';

/**
 * Where the clinic API is. While developing, Expo Go has just loaded this app
 * from your Mac, so the Mac's address is known to work from this phone: use
 * that one, even if the address in .env is out of date. Built apps use .env.
 */
function findApi() {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:4000/api';
  const host = __DEV__ ? Constants.expoConfig?.hostUri?.split(':')[0] : undefined;
  const local = /^https?:\/\/(localhost|\d+\.\d+\.\d+\.\d+)(?=[:/])/;
  if (host && /^\d+\.\d+\.\d+\.\d+$/.test(host) && local.test(fromEnv)) return fromEnv.replace(local, `http://${host}`);
  return fromEnv;
}

export const API_URL = findApi();
export const CLINIC_NAME = process.env.EXPO_PUBLIC_CLINIC_NAME || 'Clinic';

export type Gender = 'female' | 'male' | 'other';

export interface User {
  id: number;
  name: string;
  phone: string;
  role: 'patient' | 'reception' | 'doctor' | 'owner';
  birthYear: number | null;
  gender: Gender | null;
  lang: 'en' | 'ur';
}

export interface FamilyMember {
  id: number;
  name: string;
  relation: string;
  birthYear: number | null;
  gender: Gender | null;
  age: number | null;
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
  away: boolean;
}

export interface Appointment {
  id: number;
  startAt: string;
  status: 'booked' | 'checked_in' | 'with_doctor' | 'completed' | 'no_show' | 'cancelled';
  reason: string | null;
  tokenNo: number | null;
  doctor: { id: number; name: string; specialty: string; room: string | null; feePkr: number | null };
  /** The person being seen. bookedBy is set when it's a family member. */
  patient: { id: number; name: string; familyMemberId: number | null; bookedBy: string | null };
}

export interface MyVisit extends Appointment {
  advice: string | null;
  followUpDate: string | null;
}

export interface MyVisits {
  upcoming: MyVisit[];
  past: MyVisit[];
}

export interface QueuePlace {
  appointment: Appointment;
  nowToken: number | null;
  ahead: number;
  delayMinutes: number;
  expectedAt: string | null;
}

export interface DisplayDoctor {
  doctorId: number;
  name: string;
  specialty: string;
  state: 'open' | 'later' | 'done' | 'off';
  opensAt: string | null;
  nowToken: number | null;
  waiting: number;
  delayMinutes: number;
}

export interface WaitlistEntry {
  id: number;
  date: string;
  status: 'waiting' | 'offered' | 'booked' | 'declined' | 'expired' | 'removed';
  offeredStartAt: string | null;
  offerExpiresAt: string | null;
  doctor: { id: number; name: string; specialty: string };
  patient: { id: number; name: string };
}

export interface Notification {
  id: number;
  kind: string;
  message: string;
  messageUr: string | null;
  read: boolean;
  sentAtLocal: string;
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    /** The clinic already has this phone number, so a code is needed. */
    public needsCode = false,
  ) {
    super(message);
  }
}

const TOKEN_KEY = 'clinic_token';
let token: string | null = null;
let onSignedOut: () => void = () => {};

/** Called when the server ends the session (password changed, account switched off). */
export function whenSignedOut(fn: () => void) {
  onSignedOut = fn;
}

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
  const sentWith = token;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);
  try {
    res = await fetch(`${API_URL}${path}`, {
      method: options.method ?? 'GET',
      headers: { 'Content-Type': 'application/json', ...(activeLang() === 'ur' ? { 'Accept-Language': 'ur' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
    });
  } catch {
    throw new ApiError(
      0,
      __DEV__ && activeLang() === 'en'
        ? `Can't reach the clinic server at ${API_URL}. Check that the API is running on your Mac and that this phone is on the same Wi-Fi.`
        : t("Can't reach the clinic right now. Check your connection and try again."),
    );
  } finally {
    clearTimeout(timer);
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const raw = data?.message;
    if (res.status === 401 && sentWith && sentWith === token) {
      await saveToken(null);
      onSignedOut();
    }
    throw new ApiError(res.status, Array.isArray(raw) ? raw.join('. ') : raw || t('Something went wrong. Please try again.'), !!data?.needsCode);
  }
  return data as T;
}
