import type { SxProps, Theme } from '@mui/material';

import { SHELL_HEADER_OFFSET } from './shell-tokens';

/**
 * Surface primitives shared by the redesigned public pages (product detail and
 * store listing).
 *
 * These started life inside `views/product/pdp-tokens.ts`. When the store pages
 * adopted the same Digikala-derived language, keeping two copies would have let
 * the two surfaces drift a pixel at a time — which is exactly the drift the PDP
 * redesign set out to remove. `pdp-tokens` now re-exports from here under its
 * own names, so existing call sites are unchanged.
 */

/**
 * The site header is `position: sticky; top: 0` at both breakpoints, so anything
 * else that sticks has to clear it or it renders underneath.
 *
 * Re-exported from `shell-tokens` rather than restated: the header owns its own
 * height, and when the desktop header split into two rows a hardcoded copy here
 * would have silently parked every sticky panel on the site underneath it.
 */
export const SURFACE_HEADER_OFFSET = SHELL_HEADER_OFFSET;

/**
 * Where sticky content inside a page starts. The extra 8px is breathing room so
 * a stuck panel doesn't touch the header's bottom edge.
 */
export const SURFACE_STICKY_TOP = {
  xs: SURFACE_HEADER_OFFSET.xs + 8,
  md: SURFACE_HEADER_OFFSET.md + 8,
  lg: SURFACE_HEADER_OFFSET.lg + 8,
} as const;

/**
 * Card corner. `1.5` resolves to 12px via `shape.borderRadius` — the reference
 * language keeps corners tight (a 2-12px range); anything at 16px+ starts to
 * read like a decorative card rather than a practical catalog surface.
 */
export const SURFACE_CARD_RADIUS = 1.5;

/**
 * A white content card on a white page.
 *
 * Both surfaces are `#FFFFFF` by design, so the border is not decoration — it is
 * the only thing that makes the card a card. There is deliberately no shadow:
 * on a white page a column of shadowed cards reads as grey smudges rather than
 * as clean boxes.
 */
export const surfaceCardSx: SxProps<Theme> = {
  bgcolor: 'background.paper',
  border: '1px solid',
  borderColor: 'divider',
  borderRadius: SURFACE_CARD_RADIUS,
};

/**
 * The one non-white fill in the system: neutral grey for inset chrome — search
 * fields, skeletons, category tiles, image wells. Use this instead of reaching
 * for a tinted background, which would put the site back on two tones.
 */
export const surfaceMutedSx: SxProps<Theme> = {
  bgcolor: 'grey.100',
};

/** Inner padding for a standard section card. */
export const surfaceCardPadding = { xs: 1.5, md: 2 } as const;

/** Gap between stacked full-width sections. */
/** Compact storefront rhythm: related shopping sections stay visually connected. */
export const SURFACE_SECTION_GAP = { xs: 2, md: 2.5 } as const;
