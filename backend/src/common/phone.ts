import { Transform } from 'class-transformer';

/**
 * Puts a phone number in one form, so "0311 1111111", "+92 311 1111111" and
 * "923111111111" all match the same account (stored as 03111111111).
 */
export function normalisePhone(phone: string): string {
  let p = String(phone ?? '').replace(/[\s\-().]/g, '');
  if (p.startsWith('+92')) p = `0${p.slice(3)}`;
  else if (p.startsWith('0092')) p = `0${p.slice(4)}`;
  else if (p.startsWith('92') && p.length === 12) p = `0${p.slice(2)}`;
  return p;
}

/** Cleans a phone field (spaces, dashes, +92) before it is validated. */
export const CleanPhone = () => Transform(({ value }) => (typeof value === 'string' ? normalisePhone(value) : value));
