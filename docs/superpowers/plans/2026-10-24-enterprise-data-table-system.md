# Enterprise Data Table System Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build one accessible, responsive, performant `AdminDataList` contract and migrate the primary product, variant, order, and inventory tables in both Next.js projects without changing server-side query semantics.

**Architecture:** Extend the existing presentational `AdminDataList` with opt-in table capabilities rather than introducing a second grid dependency. Keep page state and server query construction in each existing controller; the table owns only interaction state such as visible columns and keyboard-safe selection presentation. Use the same source files and test contract in `padira-site` and `saraye-hamid-site`.

**Tech Stack:** Next.js App Router, React, TypeScript, MUI, Vitest, existing `AdminDataList`, `ListFilterBar`, `AppPagination`.

**Spec:** PHASE 06 — ENTERPRISE DATA TABLE SYSTEM (thread objective)

## Global Constraints

- Preserve server-side pagination, sorting and filtering semantics where already implemented.
- Do not replace paginated APIs with full-dataset fetching.
- Avoid new dependencies; use existing MUI and local components.
- Preserve row identifiers, bulk action payloads, authorization and marketplace/inventory behavior.
- Keep Persian RTL labels and keyboard operation available for every control.
- Do not run tests that mutate production inventory.

## Review Focus

- A sort click must update the existing server query state, not reorder only the current page; test controller/query serialization.
- A column hidden on desktop must remain available through an accessible column menu and not remove required row actions; test visibility and action retention.
- Selection must not silently select rows outside the current page; test visible selection, indeterminate state and Shift range.
- Refresh/error states must preserve the last known rows without showing false success; test loading-with-data and error-with-data rendering.
- RTL and narrow viewports must keep labels, focus rings, sticky headers and horizontal overflow usable; test source-level styles and accessible names.

### Task 1: Define the shared table state contract

**Files:**
- Create: `src/components/admin/data-table-types.ts` in both projects
- Create: `tests/admin-data-table-contract.test.ts` in both projects

**Interfaces:**
- `DataTableSortDirection = 'asc' | 'desc'`
- `DataTableSort = { key: string; direction: DataTableSortDirection } | null`
- `DataTableColumnVisibility = Readonly<Record<string, boolean>>`
- `DataTableErrorState = { title: ReactNode; description?: ReactNode; retry?: () => void }`

- [ ] Write tests for stable column keys, sort direction, visible-column fallback, and selection scope.
- [ ] Run the focused tests and verify the new contract tests fail before implementation.
- [ ] Implement the small shared types and pure helpers without importing page-specific business logic.
- [ ] Run the contract tests and verify they pass in both projects.

### Task 2: Upgrade `AdminDataList` interaction and state rendering

**Files:**
- Modify: `src/components/admin/data-list.tsx` in both projects
- Modify: `src/components/admin/data-list-styles.ts` in both projects
- Modify: `src/components/admin/admin-table-theme.ts` in both projects
- Test: `tests/admin-data-table.test.ts` in both projects

**Interfaces:**
- Add optional `sort`, `columnVisibility`, `onColumnVisibilityChange`, `onSortChange`, `errorState`, `stickyHeader`, and `caption` props.
- Keep existing `selection`, `footer`, `renderRowDetail`, `loading`, `emptyState`, and `getRowTone` signatures compatible.

- [ ] Write failing tests for sortable headers with `aria-sort`, accessible column visibility controls, error-with-data, skeleton loading, sticky header, and keyboard focus.
- [ ] Run the tests to confirm the failures represent missing behavior.
- [ ] Implement opt-in controls with native buttons/checkboxes, visible focus, RTL-safe styling, and no changes to data fetching.
- [ ] Keep current mobile card rendering and responsive overflow; do not add a second table implementation.
- [ ] Run focused tests, lint, and Prettier for the shared files.

### Task 3: Migrate product and variant tables

**Files:**
- Modify: `src/views/admin/catalog/products/components/products-table.products-table-view.tsx` in both projects
- Modify: `src/views/admin/catalog/variants/index.variants-view-view.tsx` in both projects
- Modify: `src/views/admin/catalog/variants/variants-filters.tsx` in both projects
- Modify: existing product/variant controllers only where they already own server query state
- Test: existing product/variant table tests plus new focused migration tests in both projects

**Interfaces:**
- Product sorting must use the existing page/controller query mechanism.
- Variant sorting must preserve `sort` values already emitted by `buildFilterParams`.
- Existing bulk actions, selected IDs, row detail controls and marketplace actions remain unchanged.

- [ ] Add tests for product/variant sort serialization, filter preservation on sort, selection across visible rows, and action-column retention.
- [ ] Run tests to establish the expected failures.
- [ ] Add column visibility defaults that keep title, status, inventory and actions visible; optional metadata may be hidden.
- [ ] Add sticky headers only at desktop table widths and preserve mobile cards.
- [ ] Verify no endpoint or payload changes with diff inspection and targeted controller tests.

### Task 4: Migrate order and inventory tables

**Files:**
- Modify: `src/views/admin/orders/components/OrdersTable.orders-table-view.tsx` in both projects
- Modify: `src/views/admin/inventory-comparison/index.inventory-comparison-view-view.tsx` in both projects
- Modify: `src/views/admin/inventory-risk/components/RiskTable.tsx` in both projects if compatible with the shared contract
- Test: order/inventory table and controller tests in both projects

**Interfaces:**
- Preserve order pagination and current selected-ID behavior.
- Preserve inventory discrepancy filters and row action callbacks.
- Error states must distinguish initial failure from refresh failure and retain existing rows on refresh failure.

- [ ] Add tests for order row actions, inventory discrepancy filtering, loading-with-data, error-with-data, and empty states.
- [ ] Run tests to establish failures.
- [ ] Migrate the compatible tables and leave specialized tables unchanged when their semantics do not fit.
- [ ] Verify no full-dataset fetch was introduced.

### Task 5: Performance, accessibility, and RTL verification

**Files:**
- Modify: shared table styles only as required
- Create: `docs/admin-data-table-system.md` in both projects
- Test: `tests/admin-data-table-a11y.test.ts` and `tests/admin-data-table-performance.test.ts` in both projects

- [ ] Test large visible-row rendering does not add per-cell global listeners, uses stable keys, and keeps skeleton count bounded.
- [ ] Test keyboard access to select-all, row selection, sort controls, column visibility, retry, and inline actions.
- [ ] Test RTL direction, Persian labels, focus-visible styles, minimum touch targets, and mobile overflow/card behavior.
- [ ] Run focused suites, full test suites, lint, format check, component-size check, and production builds in both projects.
- [ ] Run `git diff --check` and inspect changed files for backend/schema/API changes.
- [ ] Use browser inspection when an authenticated admin session is available; otherwise report visual verification as NOT VERIFIED rather than infer success.

### Task 6: Final audit

- [ ] Compare every Phase 06 requirement against tests or runtime evidence.
- [ ] Review the final diff with Plexus and run suggested validation commands.
- [ ] Record PASS, PARTIAL, or NOT VERIFIED for each requirement.
- [ ] Do not deploy or commit unless explicitly requested.
