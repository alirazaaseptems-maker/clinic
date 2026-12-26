import { humanDateTime, humanTime } from '../common/time.js';
import type { Appointment, WaitlistEntry } from '../entities/index.js';

/** Every message to a patient exists in both languages. The app shows the one they read. */
export interface Message {
  en: string;
  ur: string;
}

const DAYS = ['اتوار', 'پیر', 'منگل', 'بدھ', 'جمعرات', 'جمعہ', 'ہفتہ'];
const MONTHS = ['جنوری', 'فروری', 'مارچ', 'اپریل', 'مئی', 'جون', 'جولائی', 'اگست', 'ستمبر', 'اکتوبر', 'نومبر', 'دسمبر'];

/** "شام 5:20 بجے". Digits stay 0-9, so they match the token slip and the waiting-room screen. */
export function urduTime(at: string): string {
  const h = Number(at.slice(11, 13));
  const part = h >= 4 && h < 12 ? 'صبح' : h >= 12 && h < 16 ? 'دوپہر' : h >= 16 && h < 20 ? 'شام' : 'رات';
  return `${part} ${((h + 11) % 12) + 1}:${at.slice(14, 16)} بجے`;
}

/** "پیر، 28 دسمبر" */
export function urduDay(at: string): string {
  const d = new Date(`${at.slice(0, 10)}T00:00:00Z`);
  return `${DAYS[d.getUTCDay()]}، ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}

const urduWhen = (at: string) => `${urduDay(at)}، ${urduTime(at)}`;
const day = (at: string) => humanDateTime(at).split(',')[0];

/** " for Hamza" when the visit is for a family member, otherwise nothing. */
const forWhom = (a: Appointment) => (a.familyMember ? ` for ${a.familyMember.name}` : '');
const forWhomUr = (a: Appointment) => (a.familyMember ? ` (${a.familyMember.name} کے لیے)` : '');
const dr = (x: { doctor: Appointment['doctor'] }) => `Dr ${x.doctor.user.name}`;
const drUr = (x: { doctor: Appointment['doctor'] }) => `ڈاکٹر ${x.doctor.user.name}`;

export const messages = {
  booked: (a: Appointment): Message => ({
    en: `Booked${forWhom(a)}: ${humanDateTime(a.startAt)} with ${dr(a)}${a.doctor.room ? `, ${a.doctor.room}` : ''}. Token ${a.tokenNo}. Booking number ${a.id}. To cancel or change, use the app or call the clinic.`,
    ur: `آپ کی بکنگ ہو گئی${forWhomUr(a)}: ${urduWhen(a.startAt)}، ${drUr(a)}${a.doctor.room ? `، ${a.doctor.room}` : ''}۔ ٹوکن نمبر ${a.tokenNo}۔ بکنگ نمبر ${a.id}۔ منسوخ یا تبدیل کرنے کے لیے ایپ استعمال کریں یا کلینک کو فون کریں۔`,
  }),
  cancelledByPatient: (a: Appointment): Message => ({
    en: `Your visit on ${humanDateTime(a.startAt)} with ${dr(a)}${forWhom(a)} is cancelled.`,
    ur: `${urduWhen(a.startAt)} کو ${drUr(a)} کے ساتھ آپ کی بکنگ${forWhomUr(a)} منسوخ ہو گئی ہے۔`,
  }),
  cancelledByClinic: (a: Appointment): Message => ({
    en: `The clinic cancelled your visit on ${humanDateTime(a.startAt)} with ${dr(a)}${forWhom(a)}. Please book a new time in the app or call us.`,
    ur: `کلینک نے ${urduWhen(a.startAt)} کو ${drUr(a)} کے ساتھ آپ کی بکنگ${forWhomUr(a)} منسوخ کر دی ہے۔ براہِ کرم ایپ میں نیا وقت لیں یا ہمیں فون کریں۔`,
  }),
  doctorAway: (a: Appointment): Message => ({
    en: `Sorry, ${dr(a)} is away on ${day(a.startAt)}, so your ${humanTime(a.startAt)} visit${forWhom(a)} is cancelled. Please pick a new day in the app or call us.`,
    ur: `معذرت، ${drUr(a)} ${urduDay(a.startAt)} کو موجود نہیں ہوں گے، اس لیے ${urduTime(a.startAt)} کی بکنگ${forWhomUr(a)} منسوخ کر دی گئی ہے۔ براہِ کرم ایپ میں نیا دن چنیں یا ہمیں فون کریں۔`,
  }),
  moved: (a: Appointment, was: string): Message => ({
    en: `Moved: your visit with ${dr(a)}${forWhom(a)} is now ${humanDateTime(a.startAt)} (was ${humanDateTime(was)}). Token ${a.tokenNo}. Booking number ${a.id}.`,
    ur: `وقت بدل گیا: ${drUr(a)} کے ساتھ آپ کی بکنگ${forWhomUr(a)} اب ${urduWhen(a.startAt)} ہے (پہلے ${urduWhen(was)} تھی)۔ ٹوکن نمبر ${a.tokenNo}۔ بکنگ نمبر ${a.id}۔`,
  }),
  yourTurn: (a: Appointment): Message => ({
    en: `It's your turn${forWhom(a)}. Please go to ${a.doctor.room ?? 'the doctor'} now. ${dr(a)}, token ${a.tokenNo ?? '-'}.`,
    ur: `آپ کی باری آ گئی ہے${forWhomUr(a)}۔ براہِ کرم ابھی ${a.doctor.room ?? 'ڈاکٹر کے کمرے'} میں جائیں۔ ${drUr(a)}، ٹوکن نمبر ${a.tokenNo ?? '-'}۔`,
  }),
  lateWaiting: (a: Appointment, minutes: number): Message => ({
    en: `${dr(a)} is running about ${minutes} minutes late today. Sorry for the longer wait${forWhom(a)}. You keep your place in the queue.`,
    ur: `${drUr(a)} آج تقریباً ${minutes} منٹ لیٹ ہیں۔ زیادہ انتظار کے لیے معذرت${forWhomUr(a)}۔ قطار میں آپ کی جگہ برقرار ہے۔`,
  }),
  lateComing: (a: Appointment, minutes: number, newTime: string): Message => ({
    en: `${dr(a)} is running about ${minutes} minutes late today. Your ${humanTime(a.startAt)} visit${forWhom(a)} will be closer to ${humanTime(newTime)}.`,
    ur: `${drUr(a)} آج تقریباً ${minutes} منٹ لیٹ ہیں۔ ${urduTime(a.startAt)} کی بکنگ${forWhomUr(a)} تقریباً ${urduTime(newTime)} ہو گی۔`,
  }),
  adviceAdded: (a: Appointment): Message => ({
    en: `${dr(a)} added advice from your visit${forWhom(a)}. Open the app to read it.`,
    ur: `${drUr(a)} نے آپ کے معائنے کے بعد ہدایات لکھ دی ہیں${forWhomUr(a)}۔ پڑھنے کے لیے ایپ کھولیں۔`,
  }),
  reminderDay: (a: Appointment): Message => ({
    en: `Reminder: your visit with ${dr(a)}${forWhom(a)} is on ${humanDateTime(a.startAt)}. Can't make it? Cancel in the app so someone else can have the time.`,
    ur: `یاد دہانی: ${drUr(a)} کے ساتھ آپ کی بکنگ${forWhomUr(a)} ${urduWhen(a.startAt)} ہے۔ نہیں آ سکتے؟ ایپ میں منسوخ کر دیں تاکہ یہ وقت کسی اور کو مل سکے۔`,
  }),
  reminderHour: (a: Appointment): Message => ({
    en: `See you soon${forWhom(a)}: ${dr(a)} at ${humanTime(a.startAt)}${a.doctor.room ? `, ${a.doctor.room}` : ''}. Token ${a.tokenNo ?? '-'}.`,
    ur: `جلد ملاقات ہو گی${forWhomUr(a)}: ${drUr(a)}، ${urduTime(a.startAt)}${a.doctor.room ? `، ${a.doctor.room}` : ''}۔ ٹوکن نمبر ${a.tokenNo ?? '-'}۔`,
  }),
  slotOpened: (e: WaitlistEntry, at: string, until: string): Message => ({
    en: `A time opened up with ${dr(e)}: ${humanDateTime(at)}. It's held for you until ${humanTime(until)}. Open the app to take it.`,
    ur: `${drUr(e)} کے پاس ایک وقت خالی ہوا ہے: ${urduWhen(at)}۔ یہ ${urduTime(until)} تک آپ کے لیے محفوظ ہے۔ لینے کے لیے ایپ کھولیں۔`,
  }),
  slotLapsed: (e: WaitlistEntry): Message => ({
    en: `The time with ${dr(e)} on ${humanDateTime(e.offeredStartAt!)} went to the next patient. You can join the waitlist again in the app.`,
    ur: `${drUr(e)} کے ساتھ ${urduWhen(e.offeredStartAt!)} والا وقت اگلے مریض کو دے دیا گیا ہے۔ آپ ایپ میں دوبارہ انتظار کی فہرست میں شامل ہو سکتے ہیں۔`,
  }),
};
