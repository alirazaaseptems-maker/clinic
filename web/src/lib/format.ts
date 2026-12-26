import { activeLang, list, t } from "./lang";
import { UR_DAYS, UR_MONTHS, type Key } from "./ur";

export const TIME_ZONE = process.env.NEXT_PUBLIC_CLINIC_TIMEZONE || "Asia/Karachi";

export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export const WEEKDAYS_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** Today's date in the clinic's time zone, "YYYY-MM-DD". */
export function todayLocal(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(new Date());
}

export function nowLocal(): string {
  const p = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());
  const g = (t: string) => p.find((x) => x.type === t)?.value ?? "00";
  return `${g("year")}-${g("month")}-${g("day")} ${g("hour")}:${g("minute")}:${g("second")}`;
}

export function addDays(date: string, n: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** "10:20 AM" from "YYYY-MM-DD HH:mm:ss" or "HH:mm" */
export function time12(value: string): string {
  const hm = value.length > 8 ? value.slice(11, 16) : value.slice(0, 5);
  const [h, m] = hm.split(":").map(Number);
  if (activeLang() === "ur") {
    const part = h >= 4 && h < 12 ? "صبح" : h >= 12 && h < 16 ? "دوپہر" : h >= 16 && h < 20 ? "شام" : "رات";
    return `${part} ${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} بجے`;
  }
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

/** "Mon 29 Dec" */
export function dayLabel(date: string): string {
  const d = new Date(`${date.slice(0, 10)}T00:00:00Z`);
  if (activeLang() === "ur") return `${UR_DAYS[d.getUTCDay()]}، ${d.getUTCDate()} ${UR_MONTHS[d.getUTCMonth()]}`;
  return new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" }).format(d);
}

/** "Monday 29 December" */
export function longDay(date: string): string {
  const d = new Date(`${date.slice(0, 10)}T00:00:00Z`);
  if (activeLang() === "ur") return `${UR_DAYS[d.getUTCDay()]}، ${d.getUTCDate()} ${UR_MONTHS[d.getUTCMonth()]}`;
  return new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" }).format(d);
}

export function relativeDay(date: string): string {
  const today = todayLocal();
  if (date === today) return t("Today");
  if (date === addDays(today, 1)) return t("Tomorrow");
  return dayLabel(date);
}

export function minutesLeft(until: string): number {
  const a = new Date(`${nowLocal().replace(" ", "T")}Z`).getTime();
  const b = new Date(`${until.replace(" ", "T")}Z`).getTime();
  return Math.max(0, Math.round((b - a) / 60000));
}

export const STATUS_LABEL: Record<string, string> = {
  booked: "Booked",
  checked_in: "Waiting",
  with_doctor: "With doctor",
  completed: "Seen",
  no_show: "Missed",
  cancelled: "Cancelled",
  waiting: "On waitlist",
  offered: "Slot offered",
  declined: "Declined",
  expired: "Offer expired",
  removed: "Removed",
};

export const SOURCE_LABEL: Record<string, string> = {
  app: "App",
  walk_in: "Walk-in",
  phone: "Phone",
  waitlist: "Waitlist",
};

export const PAY_LABEL: Record<string, string> = { cash: "Cash", card: "Card", mobile: "Easypaisa or JazzCash" };
export const GENDER_LABEL: Record<string, string> = { female: "Female", male: "Male", other: "Other" };

export const rs = (n: number) => `Rs ${n.toLocaleString("en-US")}`;

/** Minutes from a clinic-local time until now. Negative when it is still to come. */
export function minutesSince(at: string): number {
  const t = (v: string) => new Date(`${v.replace(" ", "T")}Z`).getTime();
  return Math.round((t(nowLocal()) - t(at)) / 60000);
}

/** "34 years, male" */
export function personLine(p: { age: number | null; gender: string | null }): string {
  const gender = p.gender && p.gender !== "other" ? t(GENDER_LABEL[p.gender] as Key).toLowerCase() : "";
  return list(p.age !== null && (p.age < 1 ? t("Under 1 year") : p.age === 1 ? t("1 year") : t("{n} years", { n: p.age })), gender);
}

/** "Mon to Thu, Sat" from weekday numbers. */
export function daysLine(days: number[]): string {
  const order = [1, 2, 3, 4, 5, 6, 0].filter((d) => days.includes(d));
  if (order.length === 7) return t("Every day");
  if (!order.length) return t("No hours set");
  const names = activeLang() === "ur" ? UR_DAYS : WEEKDAYS_SHORT;
  const pos = (d: number) => (d + 6) % 7;
  const runs: number[][] = [];
  for (const d of order) {
    const run = runs[runs.length - 1];
    if (run && pos(run[run.length - 1]) + 1 === pos(d)) run.push(d);
    else runs.push([d]);
  }
  return list(...runs.map((r) => (r.length > 2 ? t("{from} to {to}", { from: names[r[0]], to: names[r[r.length - 1]] }) : list(...r.map((d) => names[d])))));
}

/** "December 2026" from "2026-12" */
export function monthLabel(month: string): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", month: "long", year: "numeric" }).format(new Date(`${month}-01T00:00:00Z`));
}

/** Day of the week, number and month as separate pieces, for the day buttons. */
export function dayParts(date: string): [string, string, string] {
  const d = new Date(`${date.slice(0, 10)}T00:00:00Z`);
  if (activeLang() === "ur") return [UR_DAYS[d.getUTCDay()], String(d.getUTCDate()), UR_MONTHS[d.getUTCMonth()]];
  const [wd, dd, mon] = dayLabel(date).replace(",", "").split(" ");
  return [wd, dd, mon];
}
