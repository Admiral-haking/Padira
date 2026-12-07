import type { LabelLayout } from './labels-types';

/** Page and label-grid geometry, in millimetres, for preview and print. */
export type LabelPageGeometry = {
  /** True when the layout prints onto a fixed sheet (A4, A5) rather than a roll. */
  paged: boolean;
  pageWidthMm: number;
  pageHeightMm: number;
  gridWidthMm: number;
  gridHeightMm: number;
  marginXMm: number;
  marginYMm: number;
  /** False when the tiled labels no longer fit inside the chosen sheet. */
  fits: boolean;
};

const TOLERANCE_MM = 0.01;

/**
 * Shared preview geometry. `buildPageCss` asks the printer for exactly these
 * numbers, so the on-screen page is the sheet the operator will hold.
 */
export function labelPageGeometry(layout: LabelLayout, labelCount: number): LabelPageGeometry {
  const columns = Math.max(1, layout.columns);
  const rows = Math.max(1, Math.ceil(labelCount / columns));
  const gridWidthMm = columns * layout.widthMm + (columns - 1) * layout.gapXMm;
  const gridHeightMm = rows * layout.heightMm + (rows - 1) * layout.gapYMm;

  if (layout.mode !== 'sheet') {
    // A roll page is exactly one row of labels; margins are the printer's problem.
    return {
      paged: false,
      pageWidthMm: gridWidthMm,
      pageHeightMm: gridHeightMm,
      gridWidthMm,
      gridHeightMm,
      marginXMm: 0,
      marginYMm: 0,
      fits: true,
    };
  }

  const pageWidthMm = layout.pageWidthMm ?? 210;
  const pageHeightMm = layout.pageHeightMm ?? 297;
  const fits =
    gridWidthMm + 2 * layout.marginXMm <= pageWidthMm + TOLERANCE_MM &&
    gridHeightMm + 2 * layout.marginYMm <= pageHeightMm + TOLERANCE_MM;

  return {
    paged: true,
    pageWidthMm,
    pageHeightMm,
    gridWidthMm,
    gridHeightMm,
    marginXMm: layout.marginXMm,
    marginYMm: layout.marginYMm,
    fits,
  };
}
