export function colorLookupToken(value: unknown): string {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/[يى]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[\u200c\u200f]/g, '')
    .replace(/[ـ]/g, '')
    .replace(/[\s_-]+/g, '')
    .replace(/[()،,:؛]/g, '');
}

export function generatedAttributeKey(value: unknown): string {
  const raw = String(value ?? '')
    .trim()
    .toLowerCase();
  const transliterated = raw
    .replace(/مشکی/g, 'meshki')
    .replace(/سفید/g, 'sefid')
    .replace(/قرمز/g, 'ghermez')
    .replace(/آبی/g, 'abi')
    .replace(/سبز/g, 'sabz')
    .replace(/طوسی/g, 'toosi')
    .replace(/قهوه[‌ ]ای/g, 'ghahvei')
    .replace(/طلایی/g, 'talayi')
    .replace(/نارنجی/g, 'narenji')
    .replace(/بنفش/g, 'banafshe')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 96);
  if (transliterated) return transliterated;
  let hash = 0;
  for (const char of raw) hash = (hash * 31 + char.charCodeAt(0)) | 0;
  return `value-${Math.abs(hash)}`;
}
