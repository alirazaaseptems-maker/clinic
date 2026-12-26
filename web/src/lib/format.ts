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
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

/** "Mon 29 Dec" */
export function dayLabel(date: string): string {
  const d = new Date(`${date.slice(0, 10)}T00:00:00Z`);
  return new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" }).format(d);
}

/** "Monday 29 December" */
export function longDay(date: string): string {
  const d = new Date(`${date.slice(0, 10)}T00:00:00Z`);
  return new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" }).format(d);
}

export function relativeDay(date: string): string {
  const t = todayLocal();
  if (date === t) return "Today";
  if (date === addDays(t, 1)) return "Tomorrow";
  return dayLabel(date);
}

export function minutesLeft(until: string): number {
  const a = new Date(`${nowLocal().replace(" ", "T")}Z`).getTime();
  const b = new Date(`${until.replace(" ", "T")}Z`).getTime();
  return Math.max(0, Math.round((b - a) / 60000));
}

export const STATUS_LABEL: Record<string, string> = {
  booked: "Booked",
  checked_in: "Checked in",
  completed: "Seen",
  no_show: "No-show",
  cancelled: "Cancelled",
  waiting: "Waiting",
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
