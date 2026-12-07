# Padira Design System

## Contract

The UI uses MUI and Emotion with one light RTL color scheme. Persian text uses
the local Peyda font; numeric readouts use tabular figures. The canonical
semantic contract lives in `src/theme/design-system.ts`.

## Tokens

- Page rhythm: 12px mobile, 16px small screens, 24px desktop gutters.
- Control rhythm: 8px; section rhythm: 16px mobile and 20px desktop.
- Radii: 4px compact, 8px standard, 12px large, 999px status pills.
- Surfaces: page, content, muted/inset, and divider; no page-specific hex colors.
- Status: positive, warning, negative, informative, and neutral.
- Breakpoints: 576, 768, 1024, and 1440px.
- Motion: 120ms fast, 180ms standard; all non-essential motion yields to reduced motion.
- Focus: 2px visible outline with 3px offset; never remove keyboard focus.
- Icons: use `@mui/icons-material`, 20px in controls, with 44px touch targets.
- Controls: 44px minimum button/input height, 8px input radius, 8px control gap.
- Tables: 8px row padding, 10px inline cell padding, tabular numeric figures.
- Forms: 16px field gap, 6px label gap, field-level error plus summary.

## RTL and LTR

The application defaults to RTL through MUI and the Emotion RTL cache. Use
logical properties (`marginInline`, `paddingInline`, `insetInline`) for layout.
Use `dir="ltr"` only for external identifiers, URLs, codes, and time-series
values that have an intrinsic left-to-right order.
The canonical LTR islands are external IDs, URLs, barcodes, and timestamps.

## Migration

New admin surfaces should use `designSurfaceSx`, `designTokens.semantic`, and
the shared admin table theme. Existing pages migrate incrementally when touched;
domain logic, API contracts, and marketplace state are not part of this layer.

Reusable primitives are available from `src/components/admin/design-system.tsx`:
`AdminSurface` for framed content and `AdminStatus` for semantic operational
states.
