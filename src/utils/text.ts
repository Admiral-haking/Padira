export function FilterText(str: string) {
  if (str.length < 8) return str;
  return str.substring(0, 3) + '***' + str.substring(str.length - 3);
}

const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const ZERO_WIDTH_NON_JOINER = /\u200C/g;
const INVISIBLE_CHARS = /[\u200B\u200D-\u200F\u202A-\u202E\u2060\uFEFF]/g;
const SEARCH_SPACES = /[\s\u00A0\u1680\u180E\u2000-\u200A\u2028\u2029\u202F\u205F\u3000]+/g;

export function normalizeSearchText(value: unknown): string {
  return String(value ?? '')
    .normalize('NFKC')
    .replace(ZERO_WIDTH_NON_JOINER, '')
    .replace(INVISIBLE_CHARS, ' ')
    .replace(/[يى]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[ۀة]/g, 'ه')
    .replace(/[ؤ]/g, 'و')
    .replace(/[إأآٱ]/g, 'ا')
    .replace(/[ًٌٍَُِّْـ]/g, '')
    .replace(/[۰-۹]/g, (digit) => String(PERSIAN_DIGITS.indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String(ARABIC_DIGITS.indexOf(digit)))
    .replace(SEARCH_SPACES, ' ')
    .trim()
    .toLowerCase();
}

export function escapeRegExp(value: string): string {
  return value.replace(/\\/g, '\\x5c').replace(/[.*+?^${}()|[\]]/g, '\\$&');
}

export function buildFlexibleSearchRegex(value: unknown): RegExp | null {
  const normalized = normalizeSearchText(value);
  if (!normalized) return null;

  // MongoDB's PCRE2 engine does not accept JavaScript-style \uXXXX escapes in
  // regex patterns. Put the ZWNJ character itself in the character class.
  const pattern = normalized.split(' ').map(escapeRegExp).join('[\\s‌]+');
  return new RegExp(pattern, 'i');
}

export function includesNormalizedSearch(value: unknown, search: unknown): boolean {
  const normalizedSearch = normalizeSearchText(search);
  if (!normalizedSearch) return true;
  return normalizeSearchText(value).includes(normalizedSearch);
}
