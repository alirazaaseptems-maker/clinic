import { activeLang, list, t } from './lang';
import { UR_DAYS, UR_MONTHS } from './ur';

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
  if (activeLang() === 'ur') return `${UR_DAYS[d.getUTCDay()]}، ${d.getUTCDate()} ${UR_MONTHS[d.getUTCMonth()]}`;
  return `${WD[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}

export function time12(value: string) {
  const hm = value.length > 8 ? value.slice(11, 16) : value.slice(0, 5);
  const [h, m] = hm.split(':').map(Number);
  if (activeLang() === 'ur') {
    const part = h >= 4 && h < 12 ? 'صبح' : h >= 12 && h < 16 ? 'دوپہر' : h >= 16 && h < 20 ? 'شام' : 'رات';
    return `${part} ${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} بجے`;
  }
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

export function minutesLeft(until: string) {
  const a = new Date(`${nowLocal().replace(' ', 'T')}Z`).getTime();
  const b = new Date(`${until.replace(' ', 'T')}Z`).getTime();
  return Math.max(0, Math.round((b - a) / 60000));
}

export function relativeDay(date: string) {
  const today = todayLocal();
  const tomorrow = new Date(`${today}T00:00:00Z`);
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
  if (date.slice(0, 10) === today) return t('Today');
  if (date.slice(0, 10) === tomorrow.toISOString().slice(0, 10)) return t('Tomorrow');
  return dayLabel(date);
}

export const STATUS_LABEL: Record<string, string> = {
  booked: 'Booked',
  checked_in: 'Waiting',
  with_doctor: 'With doctor',
  completed: 'Seen',
  no_show: 'Missed',
  cancelled: 'Cancelled',
};

const LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** "Monday 29 Dec" */
export function longDay(date: string) {
  const d = new Date(`${date.slice(0, 10)}T00:00:00Z`);
  if (activeLang() === 'ur') return `${UR_DAYS[d.getUTCDay()]}، ${d.getUTCDate()} ${UR_MONTHS[d.getUTCMonth()]}`;
  return `${LONG[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}

export function addDays(date: string, n: number) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export const rs = (n: number) => `Rs ${String(n).replace(/\B(?=(\d{3})+$)/g, ',')}`;

/** "Mon to Thu, Sat" from weekday numbers. */
export function daysLine(days: number[]) {
  const order = [1, 2, 3, 4, 5, 6, 0].filter((d) => days.includes(d));
  if (order.length === 7) return t('Every day');
  if (!order.length) return t('No hours set');
  const names = activeLang() === 'ur' ? UR_DAYS : WD;
  const runs: number[][] = [];
  for (const d of order) {
    const run = runs[runs.length - 1];
    if (run && ((run[run.length - 1] + 6) % 7) + 1 === (d + 6) % 7) run.push(d);
    else runs.push([d]);
  }
  return list(...runs.map((r) => (r.length > 2 ? t('{from} to {to}', { from: names[r[0]], to: names[r[r.length - 1]] }) : list(...r.map((d) => names[d])))));
}

/** Weekday, number and month as separate pieces, for the day buttons. */
export function dayParts(date: string): [string, string, string] {
  const d = new Date(`${date.slice(0, 10)}T00:00:00Z`);
  const ur = activeLang() === 'ur';
  return [(ur ? UR_DAYS : WD)[d.getUTCDay()], String(d.getUTCDate()), (ur ? UR_MONTHS : MONTHS)[d.getUTCMonth()]];
}
