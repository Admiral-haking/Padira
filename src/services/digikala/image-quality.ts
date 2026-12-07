const DIGIKALA_CDN_HOST = /(^|\.)dkstatics(?:-public)?\.digikala\.com$/i;
const TRANSFORMATION_QUERY_KEY = /^(?:x-oss-process|resize|width|height|size|quality|format)$/i;

/**
 * Turns a Digikala thumbnail URL into the highest-quality source URL we can
 * request. Digikala commonly appends an OSS transformation such as
 * `x-oss-process=image/resize,...,w_115`; downloading that URL permanently
 * stores the 115px thumbnail. Only transformation parameters are removed;
 * unrelated query parameters (for example a signed token) are retained.
 */
export function normalizeDigikalaImageUrl(value: unknown): string {
  if (typeof value !== 'string') return '';
  const raw = value.trim();
  if (!/^https?:\/\//i.test(raw)) return '';

  try {
    const url = new URL(raw);
    url.hash = '';
    if (DIGIKALA_CDN_HOST.test(url.hostname)) {
      for (const key of Array.from(url.searchParams.keys())) {
        if (TRANSFORMATION_QUERY_KEY.test(key)) url.searchParams.delete(key);
      }
    }
    return url.toString();
  } catch {
    return raw.split('#')[0];
  }
}

export function uniqueDigikalaImageUrls(values: unknown[]): string[] {
  return Array.from(new Set(values.map(normalizeDigikalaImageUrl).filter(Boolean)));
}

/**
 * Extracts URLs from all known and future nested image shapes. Variant images
 * are sometimes keyed by variant id instead of being placed in `list`, so the
 * traversal intentionally visits every nested object value and does not rely
 * on array positions or an arbitrary gallery count.
 */
export function extractDigikalaImageUrls(source: unknown): string[] {
  const urls: string[] = [];
  const seen = new Set<object>();

  const visit = (value: unknown, depth: number) => {
    if (depth > 12 || value === null || value === undefined) return;
    if (typeof value === 'string') {
      const normalized = normalizeDigikalaImageUrl(value);
      if (normalized) urls.push(normalized);
      return;
    }
    if (typeof value !== 'object') return;
    if (seen.has(value)) return;
    seen.add(value);
    if (Array.isArray(value)) {
      value.forEach((item) => visit(item, depth + 1));
      return;
    }
    Object.values(value as Record<string, unknown>).forEach((item) => visit(item, depth + 1));
  };

  visit(source, 0);
  return Array.from(new Set(urls));
}
