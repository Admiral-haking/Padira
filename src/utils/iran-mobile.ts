// Client-safe Iran mobile helpers (no server/DB imports), shared by the
// stock-notification form and service so validation stays in one place.

const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';

export function toEnglishDigits(input: string): string {
  return String(input ?? '').replace(/[۰-۹٠-٩]/g, (char) => {
    const persian = PERSIAN_DIGITS.indexOf(char);
    if (persian > -1) return String(persian);
    const arabic = ARABIC_DIGITS.indexOf(char);
    if (arabic > -1) return String(arabic);
    return char;
  });
}

const IRAN_MOBILE_RE = /^09\d{9}$/;

/** Normalise a user-entered phone to canonical `09xxxxxxxxx`, or null if invalid. */
export function normalizeIranMobile(raw: string): string | null {
  let value = toEnglishDigits(String(raw ?? '').normalize('NFKC')).replace(
    /[\s\p{Cf}\p{Z}().\-/]/gu,
    '',
  );
  if (!/^\+?\d+$/.test(value)) return null;

  if (value.startsWith('+98')) {
    const national = value.slice(3);
    value = `0${national.startsWith('0') ? national.slice(1) : national}`;
  } else if (value.startsWith('0098')) {
    const national = value.slice(4);
    value = `0${national.startsWith('0') ? national.slice(1) : national}`;
  } else if (value.startsWith('98') && (value.length === 12 || value.length === 13)) {
    const national = value.slice(2);
    value = `0${national.startsWith('0') ? national.slice(1) : national}`;
  }
  return IRAN_MOBILE_RE.test(value) ? value : null;
}
