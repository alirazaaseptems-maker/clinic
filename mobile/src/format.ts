export const TIME_ZONE = process.env.EXPO_PUBLIC_CLINIC_TIMEZONE || 'Asia/Karachi';
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function parts(date: Date) {
  // Clinic-local date and time, without relying on Intl support on older phones.
  const s = date.toLocaleString('en-CA', { timeZone: TIME_ZONE, hour12: false });
  const m = s.match(/(\d{4})-(\d{2})-(\d{2}),?\s+(\d{1,2}):(\d{2}):(\d{2})/);
  if (!m) return null;
  return { y: m[1], mo: m[2], d: m[3], h: m[4].padStart(2, '0').replace('24', '00'), mi: m[5], s: m[6] };
}

export function nowLocal(): string {
  const p = parts(new Date());
  if (!p) return new Date().toISOString().slice(0, 19).replace('T', ' ');
  return `${p.y}-${p.mo}-${p.d} ${p.h}:${p.mi}:${p.s}`;
}

export function todayLocal(): string {
  return nowLocal().slice(0, 10);
}

export function weekdayShort(date: string) {
  return WD[new Date(`${date.slice(0, 10)}T00:00:00Z`).getUTCDay()];
}

/** "Mon 29 Dec" */
export function dayLabel(date: string) {
  const d = new Date(`${date.slice(0, 10)}T00:00:00Z`);
  return `${WD[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}

export function time12(value: string) {
  const hm = value.length > 8 ? value.slice(11, 16) : value.slice(0, 5);
  const [h, m] = hm.split(':').map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

export function minutesLeft(until: string) {
  const a = new Date(`${nowLocal().replace(' ', 'T')}Z`).getTime();
  const b = new Date(`${until.replace(' ', 'T')}Z`).getTime();
  return Math.max(0, Math.round((b - a) / 60000));
}

export function relativeDay(date: string) {
  const t = todayLocal();
  const tomorrow = new Date(`${t}T00:00:00Z`);
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
  if (date.slice(0, 10) === t) return 'Today';
  if (date.slice(0, 10) === tomorrow.toISOString().slice(0, 10)) return 'Tomorrow';
  return dayLabel(date);
}

export const STATUS_LABEL: Record<string, string> = {
  booked: 'Booked',
  checked_in: 'Checked in',
  completed: 'Seen',
  no_show: 'Missed',
  cancelled: 'Cancelled',
};
