import type { SxProps, Theme } from '@mui/material';

import {
  SURFACE_CARD_RADIUS,
  SURFACE_HEADER_OFFSET,
  SURFACE_STICKY_TOP,
  surfaceCardPadding,
  surfaceCardSx,
} from '@/theme/surface-tokens';

/**
 * Layout tokens for the Digikala-style product detail page.
 *
 * The redesign borrows Digikala's information architecture — a three-column
 * desktop grid, an independent sticky buy box, a sticky section tab bar — but
 * not its palette: the CTA accent stays on the site's own `secondary` (#C2410C).
 * Keeping the geometry in one module is what makes the density consistent; the
 * old page tuned radius and padding per component and drifted.
 *
 * The card/offset primitives now live in `theme/surface-tokens` because the store
 * pages share them; the PDP-specific geometry below stays here.
 *
 * See `docs/pdp-digikala-redesign.md` for the full plan.
 */

export const PDP_HEADER_OFFSET = SURFACE_HEADER_OFFSET;

/** Height of the sticky in-page section tab bar (فاز ۵). */
export const PDP_SECTION_NAV_HEIGHT = 44;

export const PDP_STICKY_TOP = SURFACE_STICKY_TOP;

/**
 * Scroll offset for anchor jumps (`#specs`, `#reviews`, …). Has to clear the site
 * header *and* the section nav, otherwise the target heading lands behind both.
 */
export const PDP_SCROLL_MARGIN = {
  xs: PDP_HEADER_OFFSET.xs + PDP_SECTION_NAV_HEIGHT + 8,
  md: PDP_HEADER_OFFSET.md + PDP_SECTION_NAV_HEIGHT + 8,
} as const;

export const PDP_CARD_RADIUS = SURFACE_CARD_RADIUS;

/** Gap between the stacked full-width sections below the fold. */
export const PDP_SECTION_GAP = 1;

export const pdpCardSx = surfaceCardSx;

/** Inner padding for a standard section card. */
export const pdpCardPadding = surfaceCardPadding;

/**
 * Muted label / value row used by the spec lists and the buy box.
 * Digikala runs these as a two-column row with the label at `text.secondary`.
 */
export const pdpRowLabelSx: SxProps<Theme> = {
  color: 'text.secondary',
  fontSize: 13,
  flexShrink: 0,
};

export const pdpRowValueSx: SxProps<Theme> = {
  fontSize: 13,
  fontWeight: 600,
  textAlign: 'end',
  overflowWrap: 'anywhere',
};

/**
 * Desktop column split. Digikala gives the gallery and the middle column most of
 * the width and pins a narrow buy box on the inline-end side; the buy box has a
 * hard `minmax` floor because its price row and CTA stop fitting below ~260px.
 */
export const PDP_MAIN_GRID_COLUMNS = {
  xs: 'minmax(0, 1fr)',
  md: 'minmax(0, 1fr) minmax(260px, 300px)',
  lg: 'minmax(0, 0.95fr) minmax(0, 0.85fr) minmax(272px, 316px)',
} as const;

/**
 * Named grid areas per breakpoint.
 *
 * Mobile stacks in purchase order: see it, name it, choose it, buy it. The buy
 * box sits above the fold-adjacent content rather than after the spec list,
 * because the mobile sticky bar only mirrors the CTA — the price breakdown and
 * shipping rows still have to be reachable without a long scroll.
 *
 * At `md` the buy box splits off into its own column while the gallery and the
 * middle column share the remaining width; at `lg` all three separate.
 */
export const PDP_MAIN_GRID_AREAS = {
  xs: '"gallery" "summary" "buybox"',
  md: '"gallery buybox" "summary buybox"',
  lg: '"gallery summary buybox"',
} as const;
