/**
 * Normalise values coming from camera and keyboard-wedge barcode scanners.
 * GS (ASCII 29) is used by GS1 scanners as a field separator and must not be
 * sent to an exact catalogue lookup. Persian/Arabic digits are accepted too,
 * which makes a manually entered numeric barcode behave like a scanned one.
 */
export function normalizeBarcodeInput(value: unknown): string {
  if (typeof value !== 'string') return '';

  return value
    .replace(/[\u001d\r\n\u200b-\u200f\ufeff]/g, '')
    .replace(/[۰-۹]/g, (digit) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)))
    .trim();
}

/**
 * Equivalent spellings for legacy catalogue records. New edits are saved with
 * Latin digits, but older imports may still contain an all-Persian or
 * all-Arabic numeric barcode. Looking up all three forms makes a scan find the
 * same item before the legacy record is edited again.
 */
export function barcodeLookupCandidates(value: unknown): string[] {
  const canonical = normalizeBarcodeInput(value);
  if (!canonical) return [];

  const persian = canonical.replace(/\d/g, (digit) => '۰۱۲۳۴۵۶۷۸۹'[Number(digit)]);
  const arabic = canonical.replace(/\d/g, (digit) => '٠١٢٣٤٥٦٧٨٩'[Number(digit)]);
  return Array.from(new Set([canonical, persian, arabic]));
}
