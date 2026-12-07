# Visual Design System: Padira

This is the implementation contract for the storefront and admin surfaces. It
keeps the existing Peyda/RTL/MUI foundation and gives future visual work stable
tokens, states and acceptance checks.

## Art Direction

The store should feel trustworthy, curated and useful: warm red is reserved for
brand actions and price urgency, ink and stone neutrals carry the interface, and
product photography provides the visual richness. Avoid decorative gradients,
large empty hero artwork and card-within-card layouts that hide products.

## Tokens

```css
:root {
  --brand-700: #8f2020;
  --brand-600: #a52a2a;
  --brand-500: #c64242;
  --brand-100: #fbeaea;
  --ink-950: #18181b;
  --ink-700: #3f3f46;
  --ink-500: #71717a;
  --stone-100: #f4f4f5;
  --stone-200: #e4e4e7;
  --surface: #ffffff;
  --success-700: #166534;
  --success-100: #dcfce7;
  --warning-700: #a16207;
  --warning-100: #fef9c3;
  --danger-700: #b91c1c;
  --danger-100: #fee2e2;
  --info-700: #0369a1;
  --info-100: #e0f2fe;
  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-5: 20px;
  --space-6: 24px;
  --space-8: 32px;
  --space-10: 40px;
  --space-12: 48px;
  --radius-sm: 6px;
  --radius-md: 8px;
  --radius-lg: 12px;
  --shadow-sm: 0 1px 2px rgb(24 24 27 / 8%);
  --shadow-md: 0 8px 24px rgb(24 24 27 / 10%);
  --motion-fast: 120ms;
  --motion-standard: 180ms;
  --motion-slow: 280ms;
}
```

Use the same values in MUI theme overrides and Tailwind `@theme`; do not invent
one-off colors in a component. Brand text and body text must meet WCAG AA; never
use the brand red as small text on a white background unless contrast is tested.

## Type Scale

Peyda remains the primary Persian and Latin font. Use tabular numbers for prices,
stock and order values. Recommended desktop/mobile sizes: display `32/28px`, h1
`28/24px`, h2 `22/20px`, h3 `18/17px`, body `15/14px`, caption `12px` with line
heights `1.45`, `1.5`, `1.55`, `1.7`, and `1.6` respectively. Letter spacing is
zero for Persian text. Keep headings below 900 weight except for the main brand.

## Components and States

| Component | Default | Hover/focus | Disabled/error |
|---|---|---|---|
| Primary button | brand-600, 40px high, radius 8px | brand-700, visible 3px focus ring | 50% opacity, no pointer |
| Secondary button | white, 1px stone border | brand-100 background | same disabled rule |
| Product card | unframed surface, image ratio 1:1 | image scale max 1.02, shadow-sm | unavailable badge and clear CTA |
| Price | ink-950, tabular numbers | no movement | discount uses danger-700 only when real |
| Stock badge | success-100/success-700 | no color-only meaning | warning/danger with text label |
| Input | 44px minimum touch height | brand focus ring | inline error below, never placeholder-only |
| Modal/drawer | radius 12px, max width 560px | focus trapped | escape and close button always available |

Every color state also has text or an icon. Animation must stop under
`prefers-reduced-motion: reduce`; no essential information may depend on motion.

## Storefront Composition

- Desktop content width: `min(1200px, calc(100% - 32px))`; mobile gutter `16px`.
- Product grids: 2 columns mobile, 3 tablet, 4 desktop; preserve a stable image
  aspect ratio so prices never shift neighboring cards.
- PDP: gallery and purchase information share the first viewport; the next
  section remains visible below on mobile.
- Use full-width content bands for sections; reserve cards for repeated products,
  dialogs and genuinely framed tools.
- Keep RTL layout semantic: prices and Latin SKUs may use LTR islands with
  `dir="ltr"`, while labels and reading order remain RTL.

## Audit Template

```text
VIS-YYYY-NNN
Area: brand | color | type | layout | component | product | motion | a11y | performance
Severity: Critical | High | Medium | Low
Evidence: URL, viewport, screenshot, axe/Lighthouse result or code location
User impact:
Conversion risk:
Fix and token/component owner:
Verification: expected visual and measurable result
Status: open | fixed | verified | accepted-risk
```

Critical means checkout obstruction, unreadable content, inaccessible primary
action or broken product media. High means repeated component inconsistency,
mobile overlap, layout shift or misleading price/stock state. Medium is a
localized hierarchy or polish issue. Low is optional refinement.

## Score

Score each category 0–5 with evidence: hierarchy 15%, consistency 15%, product
presentation 15%, conversion clarity 15%, accessibility 15%, responsive layout
10%, performance 10%, brand strength 5%. Any Critical visual issue caps the score
at 49/100; any High issue caps it at 79/100. Re-score after every release.

## Roadmap

1. Quick wins: normalize button/input heights, remove one-off colors, add focus
   states, stabilize product image boxes, and audit price/stock semantics.
2. Mid-term: extract shared MUI tokens, document product card/PDP variants, run
   mobile accessibility and visual regression checks, and reduce PDP transfer size.
3. Long-term: build a code-based component gallery, add approved campaign imagery,
   test checkout variants, and establish a release gate for visual regressions.

## Reusable Master Prompt

> Audit this online store as a premium, conversion-focused and accessible product
> experience. Inspect the live UI, source tokens, typography, imagery, responsive
> layouts, interaction states, checkout and product data. Preserve the existing
> framework and brand unless evidence supports change. Identify Critical, High,
> Medium and Low findings with screenshots or code evidence, then implement the
> smallest durable improvements using shared tokens and reusable components.
> Verify mobile, tablet, desktop, RTL, keyboard, reduced motion, contrast, loading,
> empty, error and long-content states. Measure performance before and after; do
> not trade accessibility, reliability or conversion clarity for decoration.
