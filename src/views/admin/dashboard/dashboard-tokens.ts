/**
 * Visual vocabulary for the admin dashboard.
 *
 * Replaces `neon.ts`, which dressed the console in outer bloom, inner rim,
 * radial washes and a 44px engineering grid. Glow behind a number is what makes
 * the number hard to read, and it left the dashboard as the only surface in the
 * product not speaking the flat-card language the storefront moved to.
 *
 * Everything below uses Padira's semantic shadcn tokens.
 */

/** Chart surface, per scheme — the values the palette was validated against. */
export const CHART_SURFACE = { light: '#FFFFFF', dark: '#1E1B17' } as const;

/**
 * Categorical series colours, in fixed order. Never cycled: a fourth series
 * folds into "سایر" or becomes a small multiple.
 *
 * Validated with the dataviz validator against BOTH project surfaces under
 * `--pairs all` (these charts include non-adjacent comparisons):
 *
 *   light #FFFFFF — CVD ΔE 9.2, normal-vision ΔE 24.0, all checks pass
 *   dark  #1E1B17 — CVD ΔE 9.4, normal-vision ΔE 20.9, all checks pass
 *
 * One caveat the validator flagged: slot 3 on white sits at 2.82:1, under the
 * 3:1 bar. Wherever it carries meaning it needs a direct label or a table view —
 * see `SERIES_NEEDS_LABEL`.
 */
export const SERIES = {
  light: ['#2a78d6', '#eb6834', '#1baf7a'],
  dark: ['#3987e5', '#d95926', '#199e70'],
} as const;

/** Slot indexes whose light-mode contrast obliges a visible label. */
export const SERIES_NEEDS_LABEL = [2];

/**
 * Status colours come from the project palette, but they are NOT a categorical
 * set and must never be used as one.
 *
 * The validator rejected them as a palette on two counts: `info` (#0E7490) sits
 * at chroma 0.094 and reads gray, and `error`↔`warning` (#DC2626 ↔ #D97706) are
 * ΔE 14.4 apart in normal vision — under the 15 floor, i.e. genuinely hard to
 * tell apart even with full colour vision.
 *
 * So every status indicator on this dashboard ships colour PLUS an icon and a
 * text label. Colour alone is never the carrier.
 */
export const STATUS_TOKEN = {
  good: 'var(--success)',
  warning: 'var(--warning)',
  critical: 'var(--destructive)',
  neutral: 'var(--muted-foreground)',
} as const;

/** Resolve the dashboard's named palette colours to shared CSS tokens. */
export function dashboardColor(value: string): string {
  if (value.startsWith('var(')) return value;
  const map: Record<string, string> = {
    'primary.main': 'var(--primary)',
    'secondary.main': 'var(--accent)',
    'info.main': 'var(--muted-foreground)',
    'success.main': 'var(--success)',
    'warning.main': 'var(--warning)',
    'error.main': 'var(--destructive)',
    'text.secondary': 'var(--muted-foreground)',
  };
  return map[value] ?? value;
}

/** Accent colours for the shadcn dashboard surfaces. */
export function dashboardAccentColor(accent: string): string {
  const map: Record<string, string> = {
    primary: 'var(--primary)',
    secondary: 'var(--accent)',
    info: 'var(--muted-foreground)',
    success: 'var(--success)',
    warning: 'var(--warning)',
    error: 'var(--destructive)',
  };
  return map[accent] ?? map.primary;
}

export type StatusKey = keyof typeof STATUS_TOKEN;

/** Flat card. Same chrome as the storefront's section cards. */
export const dashboardCardSx = {
  bgcolor: 'var(--card)',
  border: '1px solid',
  borderColor: 'var(--border)',
  borderRadius: 1,
} as const;

export const dashboardCardPadding = { xs: 1.75, md: 2.25 } as const;

/** Gap between dashboard blocks. */
export const DASHBOARD_GAP = { xs: 1.5, md: 2 } as const;

/**
 * Numeric readout: tabular figures so a column of numbers keeps its digits on a
 * fixed advance width and does not shimmer as values update.
 */
export const readoutSx = {
  fontWeight: 800,
  letterSpacing: '-0.02em',
  fontVariantNumeric: 'tabular-nums',
} as const;

/**
 * Mark geometry — thin marks, 4px rounded data-ends, 2px separation.
 *
 * `barRadius` is an explicit px STRING on purpose. MUI's `sx.borderRadius`
 * multiplies a bare number by `shape.borderRadius` (8px here), so `4` silently
 * became 32px and turned every 8px bar into a full pill. Sizes like
 * `barThickness` are not on that scale and stay numbers.
 */
export const MARK = {
  barThickness: 8,
  barRadius: '4px',
  segmentGap: 2,
  lineWidth: 2,
  dotRadius: 4,
} as const;

const FA = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 0 });

/** Plain integer, Persian digits, no unit. */
export const faNumber = (value: number) => FA.format(Math.round(value));

/**
 * Compact currency for tiles, where a nine-digit toman figure would wrap.
 * Full precision belongs in the tooltip and the table view, not the tile.
 */
export function faToman(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1_000_000_000) return `${FA.format(Math.round(value / 100_000_000) / 10)} میلیارد`;
  if (abs >= 1_000_000) return `${FA.format(Math.round(value / 100_000) / 10)} میلیون`;
  if (abs >= 1_000) return `${FA.format(Math.round(value / 1_000))} هزار`;
  return FA.format(value);
}

/** Percentage, clamped so a bad ratio cannot render a 4000%-wide bar. */
export const faPercent = (value: number) => `${FA.format(Math.min(100, Math.max(0, value)))}٪`;
