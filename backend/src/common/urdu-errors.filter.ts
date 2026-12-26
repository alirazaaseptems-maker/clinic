import { type ArgumentsHost, Catch, HttpException } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';

/** Urdu for the errors a patient can meet. Anything not listed stays in English. */
const URDU: Record<string, string> = {
  'Phone number or password is wrong': 'فون نمبر یا پاس ورڈ غلط ہے',
  'Too many wrong tries. Wait 15 minutes, or reset your password.': 'بہت زیادہ غلط کوششیں ہو گئیں۔ 15 منٹ انتظار کریں یا پاس ورڈ بدلیں۔',
  'Too many wrong tries. Ask for a new code.': 'بہت زیادہ غلط کوششیں ہو گئیں۔ نیا کوڈ منگوائیں۔',
  'That code has expired. Ask for a new one.': 'اس کوڈ کا وقت ختم ہو چکا ہے۔ نیا کوڈ منگوائیں۔',
  'That code is not right. Please check it.': 'یہ کوڈ درست نہیں۔ دوبارہ دیکھ لیں۔',
  'That code was already used. Ask for a new one.': 'یہ کوڈ استعمال ہو چکا ہے۔ نیا کوڈ منگوائیں۔',
  "We couldn't send the code. Please try again or ask the front desk.": 'کوڈ نہیں بھیجا جا سکا۔ دوبارہ کوشش کریں یا استقبالیہ سے پوچھیں۔',
  'The clinic already has a record for this number. Enter the code we sent to it.': 'کلینک میں اس نمبر کا ریکارڈ پہلے سے موجود ہے۔ بھیجا گیا کوڈ لکھیں۔',
  'This phone number already has an account. Please sign in.': 'اس نمبر کا اکاؤنٹ پہلے سے موجود ہے۔ سائن اِن کریں۔',
  'Your current password is not right': 'موجودہ پاس ورڈ درست نہیں',
  'Your session has expired, please sign in again': 'براہِ کرم دوبارہ سائن اِن کریں',
  'Please sign in': 'براہِ کرم سائن اِن کریں',
  'Enter a valid phone number, e.g. 03001234567': 'درست فون نمبر لکھیں، مثلاً 03001234567',
  'Use a password of 6 to 72 characters': 'پاس ورڈ کم از کم 6 حروف کا رکھیں',
  'The code has 6 digits': 'کوڈ 6 ہندسوں کا ہوتا ہے',
  'Sorry, someone just took that slot. Please pick another.': 'معذرت، یہ وقت ابھی کسی اور نے لے لیا۔ کوئی دوسرا وقت چنیں۔',
  'You already have a visit with this doctor that day': 'اس دن اس ڈاکٹر کے ساتھ آپ کی بکنگ پہلے سے ہے',
  'That time has already passed': 'یہ وقت گزر چکا ہے',
  "That time is outside the doctor's working hours": 'یہ وقت ڈاکٹر کے اوقات سے باہر ہے',
  'The doctor is away that day': 'ڈاکٹر اس دن موجود نہیں',
  'The doctor does not work that day': 'ڈاکٹر اس دن نہیں بیٹھتے',
  'This doctor is not taking bookings': 'یہ ڈاکٹر ابھی بکنگ نہیں لے رہے',
  'That slot is being held for a patient on the waitlist': 'یہ وقت انتظار کی فہرست کے ایک مریض کے لیے محفوظ ہے',
  'You are already on the waitlist for that day': 'آپ اس دن کی انتظار کی فہرست میں پہلے سے ہیں',
  'That day has passed': 'یہ دن گزر چکا ہے',
  'Sorry, this offer has expired': 'معذرت، اس پیشکش کا وقت ختم ہو گیا',
  'There is no open offer here': 'یہ پیشکش اب موجود نہیں',
  'This visit has already started. Please call the clinic.': 'اس بکنگ کا وقت شروع ہو چکا ہے۔ کلینک کو فون کریں۔',
  'This visit has just changed. Please refresh and try again.': 'یہ بکنگ ابھی تبدیل ہوئی ہے۔ دوبارہ کوشش کریں۔',
  'Only a booked visit can be cancelled': 'یہ بکنگ اب منسوخ نہیں ہو سکتی',
  'Only a booked visit can be moved': 'اس بکنگ کا وقت اب نہیں بدلا جا سکتا',
  'Pick a different time': 'کوئی دوسرا وقت چنیں',
  'You can add up to 12 people': 'آپ 12 افراد تک شامل کر سکتے ہیں',
  'That family member is not on this account': 'یہ فرد اس اکاؤنٹ میں نہیں ہے',
};
const PATTERNS: [RegExp, string][] = [
  [/^(.+) already has a visit with this doctor that day$/, 'اس دن $1 کی اس ڈاکٹر کے ساتھ بکنگ پہلے سے ہے'],
  [/^(.+) is already on the waitlist for that day$/, '$1 اس دن کی انتظار کی فہرست میں پہلے سے ہیں'],
  [/^(.+) still has a visit booked\. Cancel it first\.$/, '$1 کی ایک بکنگ باقی ہے۔ پہلے اسے منسوخ کریں۔'],
];

export function toUrdu(text: string): string {
  if (URDU[text]) return URDU[text];
  for (const [pattern, ur] of PATTERNS) if (pattern.test(text)) return text.replace(pattern, ur);
  return text;
}

/** Answers errors in Urdu when the app asks for it (Accept-Language: ur). */
@Catch(HttpException)
export class UrduErrorsFilter extends BaseExceptionFilter {
  override catch(e: HttpException, host: ArgumentsHost) {
    const lang = String(host.switchToHttp().getRequest().headers?.['accept-language'] ?? '');
    const body = e.getResponse();
    if (!lang.startsWith('ur')) return super.catch(e, host);
    const raw = typeof body === 'string' ? { statusCode: e.getStatus(), message: body } : (body as { message?: string | string[] });
    const message = Array.isArray(raw.message) ? raw.message.map(toUrdu) : toUrdu(raw.message ?? e.message);
    return super.catch(new HttpException({ ...raw, message }, e.getStatus()), host);
  }
}
