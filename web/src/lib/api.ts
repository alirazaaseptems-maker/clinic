import { activeLang, t } from "./lang";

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
  birthYear: number | null;
  gender: Gender | null;
  lang: "en" | "ur";
}

export type Gender = "female" | "male" | "other";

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
  active: boolean;
  delayMinutes: number;
  workingDays: number[];
  hours: { weekday: number; startTime: string; endTime: string }[];
}

export interface Slot {
  startAt: string;
  endAt: string;
}

export type AppointmentStatus = "booked" | "checked_in" | "with_doctor" | "completed" | "no_show" | "cancelled";

export interface Appointment {
  id: number;
  startAt: string;
  endAt: string;
  status: AppointmentStatus;
  source: "app" | "walk_in" | "phone" | "waitlist";
  reason: string | null;
  tokenNo: number | null;
  extra: boolean;
  checkedInAt: string | null;
  startedAt: string | null;
  completedAt: string | null;
  paidPkr: number | null;
  payMethod: "cash" | "card" | "mobile" | null;
  rescheduledFromId: number | null;
  cancelledBy: "patient" | "staff" | null;
  doctor: { id: number; name: string; specialty: string; room: string | null; feePkr: number | null };
  /** The person being seen. bookedBy is the account holder when it's a family visit. */
  patient: { id: number; name: string; phone: string; age: number | null; gender: Gender | null; familyMemberId: number | null; relation: string | null; bookedBy: string | null };
}

/** A patient's own visit, with what the doctor shared. */
export interface MyVisit extends Appointment {
  advice: string | null;
  followUpDate: string | null;
}

export interface QueuePlace {
  appointment: Appointment;
  nowToken: number | null;
  ahead: number;
  delayMinutes: number;
  expectedAt: string | null;
}

export interface VisitNote {
  findings: string | null;
  advice: string | null;
  followUpDate: string | null;
}

export interface VisitDetail {
  appointment: Appointment;
  note: VisitNote | null;
  history: (Appointment & { note: VisitNote | null })[];
}

export type StatsRange = "7d" | "30d" | "12m";

export interface DoctorStats {
  range: StatsRange;
  seen: number;
  /** Null when there is no full earlier period to compare with. */
  seenBefore: number | null;
  people: number;
  newPeople: number;
  returningPeople: number;
  missed: number;
  avgVisit: number | null;
  avgWait: number | null;
  busiestWeekday: number | null;
  reasons: { label: string; count: number }[];
  buckets: { key: string; seen: number; missed: number }[];
}

export interface DoctorPatient {
  patientId: number;
  familyMemberId: number | null;
  name: string;
  phone: string;
  age: number | null;
  gender: Gender | null;
  seen: number;
  lastSeen: string | null;
  nextVisit: string | null;
}

export interface DisplayDoctor {
  doctorId: number;
  name: string;
  specialty: string;
  room: string | null;
  state: "open" | "later" | "done" | "off";
  opensAt: string | null;
  nowToken: number | null;
  nextTokens: (number | null)[];
  waiting: number;
  delayMinutes: number;
}

export interface TimeOff {
  id: number;
  fromDate: string;
  toDate: string;
  reason: string | null;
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
  messageUr: string | null;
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
  collected: number;
  avgWait: number | null;
  waitSamples: number;
}

export interface DailyReport {
  date: string;
  doctors: DoctorDay[];
  totals: Omit<DoctorDay, "doctorId" | "doctorName" | "specialty" | "freeTimes">;
}

const TOKEN_KEY = "clinic.token";

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token: string | null) {
  if (token) window.localStorage.setItem(TOKEN_KEY, token);
  else window.localStorage.removeItem(TOKEN_KEY);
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

export async function api<T>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  const token = getToken();
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method: options.method ?? "GET",
      headers: {
        "Content-Type": "application/json",
        ...(activeLang() === "ur" ? { "Accept-Language": "ur" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new ApiError(0, t("Can't reach the clinic right now. Check your connection and try again."));
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const raw = data?.message;
    const message = Array.isArray(raw) ? raw.join(". ") : raw || t("Something went wrong. Please try again.");
    if (res.status === 401 && token) {
      setToken(null);
      window.dispatchEvent(new Event("clinic:signed-out"));
    }
    throw new ApiError(res.status, message, !!data?.needsCode);
  }
  return data as T;
}
