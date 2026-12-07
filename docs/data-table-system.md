# Admin DataTable system

`AdminDataList` is the local table primitive for admin interfaces. It renders one semantic data set as a responsive table on desktop/tablet and labelled cards on narrow screens.

## Contract

- `DataColumn<T>` owns the desktop header, mobile label, width, alignment, role and optional server-side `sortKey`.
- `DataTableState` describes page/page size, search, filters, sort, column visibility and visible-row selection. It is a UI contract; each page remains responsible for serialising only query parameters supported by its existing API.
- `DataListSelection` selects visible rows only. Selection is cleared when the page or filter changes.
- `DataTablePagination` accepts `page`, `pageSize`, `total` and an `onPageChange` callback. It never fetches data or changes API semantics.

## Accessibility and responsive behavior

Sortable headers expose `aria-sort`; selection controls have row-specific labels; errors use `role="alert"`/`aria-live`; actions retain visible focus states. Tables use sticky headers only at table breakpoints. Mobile rows become cards, while inherently wide comparison tables retain controlled horizontal overflow.

## Data and performance rules

Keep search, filters, sorting and pagination server-side when the endpoint supports them. Do not fetch a full dataset for a client-side table feature. Preserve `keepPreviousData`, refresh behavior and existing payloads. Use stable row keys and memoize expensive column/derived state when a page renders large result sets.

## Migration example

Products and orders pass their existing server-filtered rows to `AdminDataList`; inventory-comparison keeps its existing row-state, sync guards and mobile representation while using the shared pagination primitive. A table must not expose a sort control unless its current API has a corresponding sort contract.
