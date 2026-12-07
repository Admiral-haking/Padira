import type { SxProps, Theme } from '@mui/material';

/**
 * Padira's product-wide visual contract.
 *
 * Values are intentionally semantic rather than page-specific so admin and
 * storefront surfaces can evolve without introducing a second colour language.
 */
export const designTokens = {
  brand: 'padira',
  direction: 'rtl' as const,
  supportedColorSchemes: ['light'] as const,
  typography: {
    family: 'Peyda',
    body: { size: 15, lineHeight: 1.8, weight: 400 },
    bodySmall: { size: 13.5, lineHeight: 1.75, weight: 400 },
    heading: { weight: 800, lineHeight: 1.5 },
    display: { weight: 900, lineHeight: 1.45 },
    numeric: { fontVariantNumeric: 'tabular-nums' as const },
  },
  spacing: { page: { xs: 12, sm: 16, md: 24 }, section: { xs: 16, md: 20 }, control: 8 },
  radii: { none: 0, sm: 4, md: 8, lg: 12, pill: 999 },
  elevation: { none: 'none', raised: '0 2px 8px rgba(16, 16, 16, 0.08)' },
  surfaces: {
    page: 'background.default',
    content: 'background.paper',
    muted: 'grey.100',
    inset: 'grey.100',
    border: 'divider',
  },
  iconography: { library: '@mui/icons-material', stroke: 1.8, buttonSize: 20, touchTarget: 44 },
  controls: {
    buttonMinHeight: 44,
    inputMinHeight: 44,
    inputRadius: 8,
    controlGap: 8,
  },
  tables: { rowPadding: 8, cellPaddingInline: 10, numeric: 'tabular-nums' as const },
  forms: { fieldGap: 16, labelGap: 6, errorPlacement: 'field-and-summary' as const },
  semantic: {
    positive: 'success.main',
    warning: 'warning.main',
    negative: 'error.main',
    informative: 'info.main',
    neutral: 'text.secondary',
  },
  breakpoints: { xs: 0, sm: 576, md: 768, lg: 1024, xl: 1440 },
  motion: {
    fast: '120ms',
    standard: '180ms',
    easing: 'cubic-bezier(0.2, 0, 0, 1)',
    reducedMotion: 'prefers-reduced-motion: reduce',
  },
  focus: { width: 2, offset: 3 },
  ltrIslands: ['external-id', 'url', 'barcode', 'timestamp'] as const,
} as const;

export const designSurfaceSx: SxProps<Theme> = {
  bgcolor: designTokens.surfaces.content,
  border: '1px solid',
  borderColor: designTokens.surfaces.border,
  borderRadius: designTokens.radii.md,
  boxShadow: designTokens.elevation.none,
};

export type DesignStatus = 'success' | 'warning' | 'error' | 'info' | 'neutral';

export const statusColor = (status: DesignStatus) =>
  designTokens.semantic[
    status === 'success'
      ? 'positive'
      : status === 'warning'
        ? 'warning'
        : status === 'error'
          ? 'negative'
          : status === 'info'
            ? 'informative'
            : 'neutral'
  ];
