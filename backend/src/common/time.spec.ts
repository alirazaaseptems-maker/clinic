import { addDays, addMonths, addMinutes, humanTime, minutesBetween, normDateTime, weekday } from './time.js';
import { localDateTime } from './local-datetime.js';

describe('clinic time helpers', () => {
  it('adds minutes across midnight', () => {
    expect(addMinutes('2026-12-31 23:50:00', 20)).toBe('2027-01-01 00:10:00');
  });
  it('adds days', () => {
    expect(addDays('2026-02-28', 1)).toBe('2026-03-01');
  });
  it('adds months, stopping at the end of short ones', () => {
    expect(addMonths('2026-12-26', -11)).toBe('2026-01-26');
    expect(addMonths('2026-03-31', -1)).toBe('2026-02-28');
    expect(addMonths('2026-12-01', 1)).toBe('2027-01-01');
  });
  it('knows the weekday', () => {
    expect(weekday('2026-12-26')).toBe(6); // Saturday
  });
  it('normalises input times', () => {
    expect(normDateTime('2026-12-28T09:20')).toBe('2026-12-28 09:20:00');
  });
  it('counts minutes between times', () => {
    expect(minutesBetween('2026-12-28 09:00:00', '2026-12-28 10:30:00')).toBe(90);
  });
  it('formats 12-hour times', () => {
    expect(humanTime('2026-12-28 00:05:00')).toBe('12:05 AM');
    expect(humanTime('2026-12-28 13:40:00')).toBe('1:40 PM');
  });
  it('reads DATETIME values back as the same wall-clock string', () => {
    expect(localDateTime.from(new Date('2026-12-28 09:20:00'))).toBe('2026-12-28 09:20:00');
  });
});

import { normalisePhone } from './phone.js';
describe('phone numbers', () => {
  it('puts every common form in one shape', () => {
    for (const p of ['03111111111', '0311 1111111', '0311-1111111', '+92 311 1111111', '+923111111111', '923111111111', '00923111111111']) {
      expect(normalisePhone(p)).toBe('03111111111');
    }
  });
});
