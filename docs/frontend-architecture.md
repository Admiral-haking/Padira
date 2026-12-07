# Frontend architecture

This repository uses Next.js 15 App Router, React 19, strict TypeScript and the `@/*` source alias.

## Boundaries

- `src/app` composes routes and keeps server/client boundaries explicit.
- `src/layout` owns storefront and admin shells.
- `src/components/ui` contains presentation-only primitives.
- `src/features/<domain>` owns domain types, pure selectors and feature hooks.
- `src/lib` and `src/utils` contain cross-feature utilities only.
- Existing schemas and API actions remain the source of truth for validation and payloads.

## Cart example

`src/features/cart/cart-domain.ts` owns typed cart data and pure quantity normalization. `CartProvider` remains the client state boundary and re-exports the legacy symbols so existing consumers keep their contract. Payment, inventory, reservation and checkout actions remain outside this module.

## Refactoring rules

Extract only logic with multiple consumers or a stable pure contract. Keep data fetching in the existing request/action layer, avoid new state libraries, and do not move backend route handlers into frontend feature folders. Measure render/API behavior before claiming a performance improvement.
