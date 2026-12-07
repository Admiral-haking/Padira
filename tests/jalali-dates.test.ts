import { describe, expect, it } from 'vitest';
import {
  gregorianToJalali,
  jalaliToGregorian,
  parseJalaliInput,
  normalizeDateInput,
  toTehranDateTime,
  daysInJalaliMonth,
} from '@/lib/jalali';

/** Independent reference: Jalali parts of a Gregorian date via Intl. */
function intlJalaliParts(gy: number, gm: number, gd: number): [number, number, number] {
  const parts = new Intl.DateTimeFormat('en-US-u-ca-persian', {
    timeZone: 'UTC',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(new Date(Date.UTC(gy, gm - 1, gd)));
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return [get('year'), get('month'), get('day')];
}

describe('jalaliToGregorian / gregorianToJalali', () => {
  it('matches known date pairs', () => {
    // The regression that broke the variant discount picker: any conversion
    // landing after January produced month 13 / negative days.
    expect(jalaliToGregorian(1405, 4, 23)).toEqual([2026, 7, 14]);
    expect(jalaliToGregorian(1400, 1, 1)).toEqual([2021, 3, 21]);
    expect(jalaliToGregorian(1403, 12, 30)).toEqual([2025, 3, 20]); // leap Esfand
    expect(jalaliToGregorian(1405, 10, 11)).toEqual([2027, 1, 1]); // January result
    expect(gregorianToJalali(2026, 7, 14)).toEqual([1405, 4, 23]);
  });

  it('round-trips and agrees with Intl across 1995–2065', () => {
    for (let ts = Date.UTC(1995, 0, 1); ts <= Date.UTC(2065, 11, 31); ts += 86_400_000 * 13) {
      const d = new Date(ts);
      const [gy, gm, gd] = [d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()];
      const jalali = gregorianToJalali(gy, gm, gd);
      expect(jalali).toEqual(intlJalaliParts(gy, gm, gd));
      expect(jalaliToGregorian(...jalali)).toEqual([gy, gm, gd]);
    }
  });

  it('knows Esfand length', () => {
    expect(daysInJalaliMonth(1403, 12)).toBe(30); // leap
    expect(daysInJalaliMonth(1404, 12)).toBe(29);
    expect(daysInJalaliMonth(1405, 6)).toBe(31);
    expect(daysInJalaliMonth(1405, 8)).toBe(30);
  });
});

describe('parseJalaliInput', () => {
  it('parses typed Jalali dates (Persian or Latin digits)', () => {
    expect(parseJalaliInput('1405/04/23', false)).toBe('2026-07-14');
    expect(parseJalaliInput('۱۴۰۵/۰۴/۲۳ ۱۴:۳۰', true)).toBe('2026-07-14T14:30');
    expect(parseJalaliInput('1405-4-23', false)).toBe('2026-07-14');
  });

  it('rejects Gregorian-year strings instead of double-converting them', () => {
    // The picker commits Gregorian "YYYY-MM-DDTHH:mm"; treating 2026 as a
    // Jalali year shifted discounts ~621 years into the future.
    expect(parseJalaliInput('2026-07-20T14:30', true)).toBeNull();
    expect(parseJalaliInput('2026/07/20', false)).toBeNull();
  });

  it('rejects malformed input', () => {
    expect(parseJalaliInput('1405/13/01', false)).toBeNull();
    expect(parseJalaliInput('not a date', false)).toBeNull();
    expect(parseJalaliInput('', false)).toBe('');
  });
});

describe('normalizeDateInput', () => {
  it('keeps the Persian smart-discount window used by the admin form', () => {
    const start = normalizeDateInput('۱۴۰۵/۰۷/۰۹ ۱۴:۰۵');
    const end = normalizeDateInput('۱۴۰۵/۰۷/۲۲ ۱۴:۰۰');

    expect(toTehranDateTime(start)).toBe('2026-10-01 14:05:00');
    expect(toTehranDateTime(end)).toBe('2026-10-14 14:00:00');
  });

  it('anchors the Gregorian picker value to Tehran (+03:30)', () => {
    expect(normalizeDateInput('2026-07-20T14:30')).toBe('2026-07-20T11:00:00.000Z');
  });

  it('accepts typed Jalali text and lands on the same instant', () => {
    expect(normalizeDateInput('1405/04/29 14:30')).toBe(normalizeDateInput('2026-07-20T14:30'));
  });

  it('treats a bare date as Tehran midnight', () => {
    expect(normalizeDateInput('1405/04/29')).toBe('2026-07-19T20:30:00.000Z');
  });

  it('passes zoned ISO strings through unchanged', () => {
    expect(normalizeDateInput('2026-07-20T11:00:00.000Z')).toBe('2026-07-20T11:00:00.000Z');
  });

  it('returns undefined for empty/invalid input', () => {
    expect(normalizeDateInput(undefined)).toBeUndefined();
    expect(normalizeDateInput('  ')).toBeUndefined();
    expect(normalizeDateInput('garbage')).toBeUndefined();
  });

  it('produces the Tehran wall-clock Digikala expects end-to-end', () => {
    expect(toTehranDateTime(normalizeDateInput('2026-07-20T14:30'))).toBe('2026-07-20 14:30:00');
    expect(toTehranDateTime(normalizeDateInput('۱۴۰۵/۰۴/۲۹ ۱۴:۳۰'))).toBe('2026-07-20 14:30:00');
  });
});
