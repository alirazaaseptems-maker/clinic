/**
 * All appointment times are stored as clinic-local wall-clock strings
 * ("YYYY-MM-DD HH:mm:ss") in the clinic's time zone (CLINIC_TIMEZONE).
 * That keeps the database readable and avoids time-zone drift.
 * Arithmetic is done by treating the string as UTC, which is safe because
 * the string never leaves clinic-local time.
 */

export function clinicTimeZone(): string {
  return process.env.CLINIC_TIMEZONE || 'Asia/Karachi';
}

/** Current clinic-local time as "YYYY-MM-DD HH:mm:ss". */
export function nowLocal(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: clinicTimeZone(),
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date());
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '00';
  return `${get('year')}-${get('month')}-${get('day')} ${get('hour')}:${get('minute')}:${get('second')}`;
}

export function todayLocal(): string {
  return nowLocal().slice(0, 10);
}

function toDate(local: string): Date {
  const s = local.length === 10 ? `${local}T00:00:00Z` : `${local.replace(' ', 'T')}Z`;
  return new Date(s);
}

function fromDate(d: Date): string {
  return d.toISOString().slice(0, 19).replace('T', ' ');
}

export function addMinutes(local: string, minutes: number): string {
  return fromDate(new Date(toDate(local).getTime() + minutes * 60_000));
}

export function addDays(date: string, days: number): string {
  return fromDate(new Date(toDate(date).getTime() + days * 86_400_000)).slice(0, 10);
}

/** 0 = Sunday … 6 = Saturday */
export function weekday(date: string): number {
  return toDate(date).getUTCDay();
}

/** Same day of the month `months` away, or the month's last day when it's shorter. */
export function addMonths(date: string, months: number): string {
  const y = Number(date.slice(0, 4));
  const m = Number(date.slice(5, 7)) - 1 + months;
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m, Math.min(Number(date.slice(8, 10)), last))).toISOString().slice(0, 10);
}

export function minutesBetween(a: string, b: string): number {
  return Math.round((toDate(b).getTime() - toDate(a).getTime()) / 60_000);
}

/** Normalises "HH:mm" or "HH:mm:ss" to "HH:mm:ss". */
export function normTime(t: string): string {
  return t.length === 5 ? `${t}:00` : t;
}

/** Normalises "YYYY-MM-DD HH:mm" / "YYYY-MM-DDTHH:mm(:ss)" to "YYYY-MM-DD HH:mm:ss". */
export function normDateTime(s: string): string {
  const v = s.replace('T', ' ').slice(0, 19);
  return v.length === 16 ? `${v}:00` : v;
}

export function isValidDate(date: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(toDate(date).getTime());
}

export function isValidDateTime(s: string): boolean {
  return /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(:\d{2})?$/.test(s) && !Number.isNaN(toDate(normDateTime(s)).getTime());
}

/** Human form used in messages, e.g. "Mon 29 Dec, 10:20 AM". */
export function humanDateTime(local: string): string {
  const d = toDate(local);
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'UTC',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  })
    .format(d)
    .replace(/\bam\b/, 'AM')
    .replace(/\bpm\b/, 'PM');
}

/** Age in whole years from a birth year, or null when it isn't known. */
export function ageFrom(birthYear: number | null | undefined): number | null {
  return birthYear ? Math.max(0, Number(todayLocal().slice(0, 4)) - birthYear) : null;
}

/** "8:20 PM" */
export function humanTime(local: string): string {
  const [h, m] = local.slice(11, 16).split(':').map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}
