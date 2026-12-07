/**
 * The seller code written to a Digikala destination must be the code of the
 * source Digikala variant. A local barcode/SKU is a separate identity and is
 * intentionally not considered by this selector.
 */
export type DigikalaSellerCodeInput = {
  supplier_code?: unknown;
  seller_code?: unknown;
  sellerCode?: unknown;
  site_supplier_code?: unknown;
  seller?: { code?: unknown; supplier_code?: unknown; seller_code?: unknown } | null;
  supplier?: { code?: unknown; supplier_code?: unknown; seller_code?: unknown } | null;
};

const DIGIT_MAP = new Map([
  ...Array.from('۰۱۲۳۴۵۶۷۸۹', (digit, index) => [digit, String(index)] as const),
  ...Array.from('٠١٢٣٤٥٦٧٨٩', (digit, index) => [digit, String(index)] as const),
]);

const UNICODE_DASHES = /[‐‑‒–—−﹘﹣－]/g;
const INVISIBLE_CODE_MARKS = /[\u200b\u200c\u200d\u200e\u200f\u202a-\u202e\ufeff]/g;

/** Return a stable, transport-safe representation of a Digikala seller code. */
export function normalizeDigikalaSellerCode(value: unknown): string {
  if (value == null) return '';
  return String(value)
    .normalize('NFKC')
    .replace(/[۰-۹٠-٩]/g, (digit) => DIGIT_MAP.get(digit) ?? digit)
    .replace(INVISIBLE_CODE_MARKS, '')
    .replace(UNICODE_DASHES, '-')
    .replace(/\s+/g, '')
    .trim();
}

/**
 * Select only the platform seller-code fields, in their canonical precedence.
 * `site_supplier_code` is deliberately excluded: it identifies the local
 * catalogue mapping and must remain available separately for stock policy.
 */
export function pickDigikalaSellerCode(input: DigikalaSellerCodeInput): string {
  for (const value of [
    input.supplier_code,
    input.seller_code,
    input.sellerCode,
    input.seller?.code,
    input.seller?.supplier_code,
    input.seller?.seller_code,
    input.supplier?.code,
    input.supplier?.supplier_code,
    input.supplier?.seller_code,
  ]) {
    const normalized = normalizeDigikalaSellerCode(value);
    if (normalized) return normalized;
  }
  return '';
}
