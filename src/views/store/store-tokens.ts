/**
 * Layout tokens for the Digikala-style store listing.
 *
 * Card chrome and sticky offsets are shared with the product page via
 * `theme/surface-tokens` so the two surfaces stay one visual system; what lives
 * here is the listing-specific geometry.
 *
 * See `docs/pdp-digikala-redesign.md` (بخش دوم) for the plan.
 */
export {
  SURFACE_SECTION_GAP as STORE_SECTION_GAP,
  SURFACE_STICKY_TOP as STORE_STICKY_TOP,
  surfaceCardPadding as storeCardPadding,
  surfaceCardSx as storeCardSx,
} from '@/theme/surface-tokens';

/**
 * Filter sidebar width. Digikala runs a narrow fixed rail; below ~230px the
 * longer attribute labels ("رنگ بندی", "سایز") start wrapping mid-word.
 */
export const STORE_SIDEBAR_WIDTH = 252;

/**
 * Desktop splits into sidebar + content at `md`. Below that the sidebar becomes
 * the mobile filter drawer, so the grid is a single column.
 */
export const STORE_MAIN_GRID_COLUMNS = {
  xs: 'minmax(0, 1fr)',
  md: `${STORE_SIDEBAR_WIDTH}px minmax(0, 1fr)`,
} as const;

export const STORE_MAIN_GRID_AREAS = {
  xs: '"content"',
  md: '"sidebar content"',
} as const;
