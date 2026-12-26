/**
 * Layout tokens for the site shell — header and footer.
 *
 * The shell used to paint itself with hardcoded near-black gradients and
 * `common.white` text, so it ignored the colour scheme entirely: in light mode a
 * near-black header sat on top of a warm #FAF7F2 page. These tokens move the
 * shell onto the same theme surfaces the redesigned product and store pages use
 * (`theme/surface-tokens`), which is what makes the whole site read as one system.
 *
 * See `docs/shell-redesign.md`.
 */

/**
 * Below this the shell renders its compact (mobile) form.
 *
 * Was `lg` (1200px), which handed a 900-1200px tablet the 62px phone header even
 * though it has room for the full one. `md` is where the desktop layout actually
 * starts fitting.
 */
export const SHELL_BREAKPOINT = 'lg' as const;

/** Desktop header uses a compact identity/search row and a short nav row. */
export const SHELL_HEADER_PRIMARY_ROW = 48;
export const SHELL_HEADER_NAV_ROW = 36;
export const SHELL_HEADER_DESKTOP_TOTAL = SHELL_HEADER_PRIMARY_ROW + SHELL_HEADER_NAV_ROW + 8 + 1;

/**
 * Nav-row link type.
 *
 * Deliberately light: 500 at 15px in `text.primary`, not the 600/13px in
 * `text.secondary` this row used to carry. Small-and-bold-and-grey reads as
 * disabled chrome; the reference storefronts set primary navigation at roughly
 * body size in near-black and let whitespace do the separating.
 */
export const SHELL_NAV_LINK_FONT_SIZE = 13;
export const SHELL_NAV_LINK_FONT_WEIGHT = 500;

/** Breathing room between nav links. Tight gaps are what made the row read as a toolbar. */
export const SHELL_NAV_LINK_GAP = 1;

/** Compact header keeps its single row, with the brand beside search. */
export const SHELL_HEADER_MOBILE = 56;

/**
 * Sticky offset for in-page chrome that must clear the header.
 *
 * Product and store pages read this through `surface-tokens`, so the two must
 * agree — a mismatch parks a sticky panel under the header.
 */
export const SHELL_HEADER_OFFSET = {
  xs: SHELL_HEADER_MOBILE + 40,
  md: SHELL_HEADER_MOBILE + 40,
  lg: SHELL_HEADER_DESKTOP_TOTAL,
} as const;

/**
 * Above MUI's drawer (1200) would trap the header over its own mega-menu
 * overlay; 1100 keeps it above page content and below modals.
 */
export const SHELL_HEADER_Z_INDEX = 1100;

/** Minimum tap target. WCAG 2.2 target-size (minimum) asks for 24px; 44px is the comfortable iOS/Android figure. */
export const SHELL_TAP_TARGET = 44;

/**
 * The shell surface: a paper background with a hairline edge, matching the
 * section cards on the redesigned pages instead of a decorative gradient.
 */
export const shellSurfaceSx = {
  bgcolor: 'background.paper',
  color: 'text.primary',
} as const;

/** Subtle separation from page content without a shadow stack. */
export const shellBorderSx = {
  borderColor: 'divider',
} as const;

/**
 * Icon buttons in the shell. Theme-driven, so they invert correctly in dark mode
 * rather than staying white-on-white.
 */
export const shellIconButtonSx = {
  width: SHELL_TAP_TARGET,
  height: SHELL_TAP_TARGET,
  color: 'text.secondary',
  '&:hover': { bgcolor: 'action.hover', color: 'text.primary' },
} as const;
