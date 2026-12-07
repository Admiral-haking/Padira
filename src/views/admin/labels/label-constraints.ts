import type { LabelLayout } from './labels-types';

/**
 * Smallest printable barcode, in millimetres. Below this the bars stop being
 * resolvable by the shop's own scanner gun.
 */
export const MIN_BARCODE_HEIGHT_MM = 4;

/**
 * A barcode may never eat the label it sits on, so its height is bounded by the
 * chosen stock. Without this a height saved for a 100×150 label would silently
 * overflow every 50×30 label printed afterwards.
 */
export function maxBarcodeHeightMm(layout: LabelLayout): number {
  return Math.max(MIN_BARCODE_HEIGHT_MM, Math.round(layout.heightMm * 0.6 * 10) / 10);
}

/** Keep a stored barcode height valid for the label stock it will print on. */
export function clampBarcodeHeightMm(layout: LabelLayout, value: number): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return Math.min(10, maxBarcodeHeightMm(layout));
  return Math.min(maxBarcodeHeightMm(layout), Math.max(MIN_BARCODE_HEIGHT_MM, parsed));
}
