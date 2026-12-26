export const ROLES = ['patient', 'reception', 'doctor', 'owner'] as const;
export type Role = (typeof ROLES)[number];

export const APPOINTMENT_STATUSES = ['booked', 'checked_in', 'completed', 'no_show', 'cancelled'] as const;
export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

export const APPOINTMENT_SOURCES = ['app', 'walk_in', 'phone', 'waitlist'] as const;
export type AppointmentSource = (typeof APPOINTMENT_SOURCES)[number];

export const WAITLIST_STATUSES = ['waiting', 'offered', 'booked', 'declined', 'expired', 'removed'] as const;
export type WaitlistStatus = (typeof WAITLIST_STATUSES)[number];

export interface AuthUser {
  id: number;
  role: Role;
  name: string;
  phone: string;
}
