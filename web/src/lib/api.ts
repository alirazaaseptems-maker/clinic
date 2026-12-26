export const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000/api";
export const CLINIC_NAME = process.env.NEXT_PUBLIC_CLINIC_NAME || "Clinic";

export type Role = "patient" | "reception" | "doctor" | "owner";

export interface User {
  id: number;
  name: string;
  phone: string;
  email: string | null;
  role: Role;
  doctorId: number | null;
}


export interface Doctor {
  id: number;
  userId: number;
  name: string;
  phone: string;
  specialty: string;
  slotMinutes: number;
  room: string | null;
  feePkr: number | null;
  active: boolean;
  workingDays: number[];
  hours: { weekday: number; startTime: string; endTime: string }[];
}

export interface Slot {
  startAt: string;
  endAt: string;
}

export type AppointmentStatus = "booked" | "checked_in" | "completed" | "no_show" | "cancelled";

export interface Appointment {
  id: number;
  startAt: string;
  endAt: string;
  status: AppointmentStatus;
  source: "app" | "walk_in" | "phone" | "waitlist";
  reason: string | null;
  rescheduledFromId: number | null;
  cancelledBy: "patient" | "staff" | null;
  doctor: { id: number; name: string; specialty: string; room: string | null };
  patient: { id: number; name: string; phone: string };
}

export interface WaitlistEntry {
  id: number;
  date: string;
  status: "waiting" | "offered" | "booked" | "declined" | "expired" | "removed";
  offeredStartAt: string | null;
  offerExpiresAt: string | null;
  appointmentId: number | null;
  note: string | null;
  joinedAt: string;
  doctor: { id: number; name: string; specialty: string };
  patient: { id: number; name: string; phone: string };
}

export interface Notification {
  id: number;
  kind: string;
  message: string;
  read: boolean;
  sentAtLocal: string;
}

export interface DoctorDay {
  doctorId: number;
  doctorName: string;
  specialty: string;
  totalSlots: number;
  booked: number;
  cancelled: number;
  free: number;
  freeTimes: string[];
  walkIns: number;
  phoneBookings: number;
  fromWaitlist: number;
  completed: number;
  noShows: number;
  waiting: number;
  fillRate: number;
}

export interface DailyReport {
  date: string;
  doctors: DoctorDay[];
  totals: Omit<DoctorDay, "doctorId" | "doctorName" | "specialty" | "freeTimes">;
}

const TOKEN_KEY = "clinic.token";

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null) {
  if (token) window.localStorage.setItem(TOKEN_KEY, token);
  else window.localStorage.removeItem(TOKEN_KEY);
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export async function api<T>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  const token = getToken();
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method: options.method ?? "GET",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new ApiError(0, "Can't reach the clinic server. Is the API running?");
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const raw = data?.message;
    const message = Array.isArray(raw) ? raw.join(". ") : raw || `Something went wrong (${res.status})`;
    if (res.status === 401 && token) setToken(null);
    throw new ApiError(res.status, message);
  }
  return data as T;
}
