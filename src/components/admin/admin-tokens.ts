import type { SxProps, Theme } from '@mui/material';

import { SURFACE_CARD_RADIUS } from '@/theme/surface-tokens';
import { designSurfaceSx } from '@/theme/design-system';

/**
 * Visual vocabulary shared by the admin list pages.
 *
 * The four heavy list surfaces — products, variants, orders and tracking — each
 * grew their own card chrome: `borderRadius: 2` here, `1.5` there, one `Paper`
 * with a tinted background, one `Card variant="outlined"` with a hand-rolled
 * `rgba(text-secondaryChannel / 0.24)` border. Four radii and three border
 * recipes on pages users move between in a single task is what made the panel
 * read as four products.
 *
 * There is deliberately nothing new invented here: the card is the storefront's
 * `surfaceCardSx`, so the admin and the shop stay one system and a change to the
 * card lands everywhere at once.
 */

export const ADMIN_CARD_RADIUS = SURFACE_CARD_RADIUS;

/** Flat card — 1px hairline, 8px corner, no shadow. */
export const adminCardSx: SxProps<Theme> = designSurfaceSx;

/** Inner padding for a standard admin card. */
export const adminCardPadding = { xs: 1.5, md: 2 } as const;

/** Gap between stacked blocks on an admin page. */
export const ADMIN_GAP = { xs: 1.5, md: 2 } as const;

/** Page gutters. Narrower than the storefront's: admin tables want the width. */
export const ADMIN_PAGE_PADDING = { xs: 1.5, sm: 2, md: 3 } as const;
export const ADMIN_PAGE_BLOCK_PADDING = { xs: 2, md: 3 } as const;

/**
 * The breakpoint where a row stops being a table row and becomes a card.
 *
 * Below this, every list page here renders stacked cards instead of a table:
 * the products table was a 699px table inside a 311px viewport, which is a
 * sideways scroll for every single row. One shared value so the four pages
 * cannot disagree about where that switch happens.
 */
export const ADMIN_TABLE_BREAKPOINT = 'md' as const;

/**
 * Numeric readout. Tabular figures keep a column of Persian digits on a fixed
 * advance width, so prices and stock counts stop shimmering as they update.
 */
export const adminReadoutSx = {
  fontWeight: 800,
  letterSpacing: '-0.01em',
  fontVariantNumeric: 'tabular-nums',
} as const;

const FA_INTEGER = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 0 });
const FA_DECIMAL = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 3 });

/** Persian integer. Falls back to an em dash so a table never prints "NaN". */
export function faNumber(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return '—';
  return Number.isInteger(value) ? FA_INTEGER.format(value) : FA_DECIMAL.format(value);
}

/** Persian toman amount with its unit. */
export function faToman(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return '—';
  return `${FA_INTEGER.format(Math.round(value))} تومان`;
}

/**
 * Percentage in Persian digits.
 *
 * The orders metric tiles printed `سهم 0%` — a Latin zero mid-sentence in an
 * otherwise fully Persian-numeraled page, because the share was interpolated
 * straight from `Math.round`. Clamped too, so a bad ratio cannot render a
 * 4000%-wide progress bar.
 */
export function faPercent(value: number): string {
  const safe = Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : 0;
  return `${FA_INTEGER.format(Math.round(safe))}٪`;
}

/** Full text in admin cells; long titles and identifiers wrap inside their column. */
export const adminFullTextSx = {
  minWidth: 0,
  whiteSpace: 'normal',
  overflowWrap: 'anywhere',
} as const;
