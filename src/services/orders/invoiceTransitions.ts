import type { InvoiceProgressState } from '@/orders/constants/progress';
import type { InvoiceStatus } from '@/services/orders/invoiceTypes';

/**
 * Whether a status keeps the order's units off the shelf.
 *
 * There is deliberately no table of allowed status pairs. Orders land in the
 * wrong state for reasons a transition graph cannot model — a replayed gateway
 * callback, a marketplace reporting late, an operator picking the wrong button —
 * and the admin panel is where that gets corrected, in whichever direction it
 * needs to go. A closed graph turned every one of those into a database edit.
 *
 * What still fails closed is the consequence rather than the pair, and this axis
 * is what derives it: `false -> true` deducts inventory and re-redeems the offer
 * (aborting the whole transition when the units are gone), `true -> false`
 * restores and releases, and a move between two statuses on the same side leaves
 * the catalog alone. See `applyInvoiceStatusTransition`.
 */
export const STATUS_HOLDS_STOCK: Record<InvoiceStatus, boolean> = {
  draft: false,
  pending: true,
  paid: true,
  canceled: false,
  refunded: false,
};

export function statusHoldsStock(status: InvoiceStatus): boolean {
  return STATUS_HOLDS_STOCK[status] ?? false;
}

export const PROGRESS_TRANSITIONS: Record<InvoiceProgressState, InvoiceProgressState[]> = {
  'in-progress': ['packaged-posted'],
  'packaged-posted': ['order-finished'],
  'order-finished': [],
};

export type ProgressTimestampField = 'inProgressAt' | 'packagedPostedAt' | 'orderFinishedAt';

export const PROGRESS_TIMESTAMP_FIELD: Record<InvoiceProgressState, ProgressTimestampField> = {
  'in-progress': 'inProgressAt',
  'packaged-posted': 'packagedPostedAt',
  'order-finished': 'orderFinishedAt',
};

export function canTransitionProgress(
  current: InvoiceProgressState | undefined,
  next: InvoiceProgressState,
): boolean {
  if (!current) {
    return true;
  }
  if (current === next) {
    return true;
  }
  return PROGRESS_TRANSITIONS[current]?.includes(next) ?? false;
}
