# Dashboard Card System

The admin dashboard uses a small set of display primitives so metrics remain readable across light/dark themes and RTL breakpoints.

- `dashboard-tokens.ts`: shared spacing, flat surface chrome, numeric formatting, and chart/status tokens.
- `DashboardPanel.tsx`: one panel header rhythm plus explicit `ready`, `loading`, `error`, and `empty` states.
- `StatTile.tsx`: KPI readouts with tabular figures, directional icon, and optional trend line.
- `BarMeter.tsx`: a labeled magnitude comparison; the label and value remain visible when color is unavailable.
- `StatusRail.tsx` and `OperationalMetricsPanel.tsx`: live operational context and risk signals sourced from the existing API responses.

Panel state is presentation-only. API queries, refresh intervals, formulas, and business meanings stay in their existing controllers and services.

Responsive rules: panel headers stack below `sm`, content uses `minWidth: 0`, numbers use tabular figures, and no information depends on color alone.

State contract: panels render `ready`, `loading`, `error`, and `empty` explicitly. Loading uses a reserved skeleton shape with `aria-busy` and a status label; errors use `role="alert"`; empty content uses `role="status"`. New dashboard sections should use these primitives instead of creating nested ad-hoc cards.
