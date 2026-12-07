const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';

function toAsciiDigits(value: string): string {
  return [...value]
    .map((char) => {
      const persianIndex = PERSIAN_DIGITS.indexOf(char);
      if (persianIndex >= 0) return String(persianIndex);
      const arabicIndex = ARABIC_DIGITS.indexOf(char);
      return arabicIndex >= 0 ? String(arabicIndex) : char;
    })
    .join('');
}

/**
 * Keep the database's canonical Iranian mobile representation stable while
 * accepting the formats users commonly paste from their phone/address book.
 * Non-Iranian values are only cleaned, not rejected here; the existing form
 * and API validation remain responsible for deciding whether a value is valid.
 */
export function normalizeIranianPhone(value: unknown): string {
  if (value == null) return '';
  const input = toAsciiDigits(String(value).trim());
  const compact = input.replace(/[^\d+]/g, '');

  if (compact.startsWith('+98')) return `0${compact.slice(3)}`;
  if (compact.startsWith('0098')) return `0${compact.slice(4)}`;
  if (compact.startsWith('98') && compact.length === 12) return `0${compact.slice(2)}`;
  if (compact.startsWith('9') && compact.length === 10) return `0${compact}`;
  return compact;
}

export function resolveUserId(user: { id?: unknown; _id?: unknown } | null | undefined) {
  const value = user?.id ?? user?._id;
  const normalized = value == null ? '' : String(value);
  return normalized || undefined;
}
