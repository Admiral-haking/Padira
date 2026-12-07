# Frontend architecture refactor backlog — Padira

Baseline: 2026-10-27. This document is an audit and implementation order; it does not change runtime behavior by itself.

## Findings

| Priority | Area | Evidence | Problem | Safe next step | Verification |
|---|---|---|---|---|---|
| P0 | Admin shell/navigation | `src/layout/components/admin-menu.tsx`, `admin-navigation.ts`, `use-admin-menu-model.ts` | Navigation metadata, icon JSX, permission filtering, and presentation are coupled; the same shell exists in Saraye. | Extract a pure navigation contract first, then keep site-specific visibility predicates at the boundary. | Typecheck, menu-route matrix test, desktop/mobile route smoke test |
| P0 | Marketplace transfer | `src/views/admin/digikala/components/variant.variant-controller.ts`, `src/views/admin/marketplace-product-creation/index.tsx` | Large controller/view files mix API calls, transfer state, and table rendering; timeout/read-back states are easy to conflate. | Move transfer state machine and API client into feature services; retain current UI as adapter. | Focused transfer tests, timeout/read-back fixtures, browser verification |
| P1 | Inventory comparison | `src/views/admin/inventory-comparison/**` | Row derivation, filters, and mutation actions are coupled; filtering can diverge from displayed status. | Introduce a typed row-view model and pure filter predicates. | Red-row filter tests, variant-level reconciliation tests |
| P1 | Product/variant forms | `src/views/admin/catalog/products/**`, `catalog/variants/**` | Validation, normalization, AI/manual import repair, and rendering overlap. | Centralize schemas/normalizers; keep AI optional and manual path deterministic. | Schema fixtures for colors, duplicate keys, missing attributes, manual import |
| P1 | Orders | `src/views/admin/orders/**` | Invoice detail and Tapin shipment cards are oversized and contain transport/business decisions. | Extract typed shipment summary and provider adapters without changing routes. | Order fixture tests and responsive browser checks |
| P2 | Admin settings/content | `src/views/admin/site-settings/**`, `blog/**`, `slide/**` | Repeated form layout and upload patterns; weak shared contracts. | Reuse existing upload/form primitives; do not add a new UI dependency. | Component check, accessibility, build |
| P2 | Shared styles | `src/layout/admin/admin-theme.tsx`, local `sx` objects | Tokens are partly centralized but many pages still encode spacing/colors locally. | Add semantic tokens incrementally and migrate one surface at a time. | Visual snapshots/manual RTL review |

## Invariants

- Preserve App Router routes, permissions, API contracts, integer Toman values, and per-variant inventory semantics.
- A transfer is not successful without destination variant identity and read-back verification.
- AI is advisory; manual product import remains fully usable when AI is unavailable.
- No shared package extraction is accepted until both projects pass their own checks.

## Safe order

1. Pure contracts and tests (navigation, transfer result, inventory row, product normalization).
2. Domain hooks/API services with compatibility adapters.
3. Presentation extraction for one route at a time.
4. Shared package extraction only after identical-file drift is measured and package boundaries are proven.
5. Sequential builds and browser checks for both sites; only then commit/deploy.
