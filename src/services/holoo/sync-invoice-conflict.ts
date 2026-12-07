import { setServiceInfo } from '@/services/settings/servicesService';

import { HOLOO_CONNECTION_ID } from '@/holoo/constants/config';
import { listHolooInvoices } from './invoice';
import { type SyncMarker } from './sync-invoice-helpers';

/**
 * Holoo returned 409 — the invoice id/number already exists. This happens when a
 * previous run posted the document but crashed before writing the dedup marker.
 * We must NOT re-post (that would duplicate the accounting document). Instead,
 * best-effort match the existing invoice by customer + date + type (+ sum as a
 * tiebreaker). If the match is unambiguous we recover its ErpCode; otherwise we
 * persist a `conflict` marker so the caller stops retrying and flags it for review.
 */
export async function reconcileConflict(
  markerKey: string,
  match: { customererpcode: string; date: string; type: number; total: number },
): Promise<SyncMarker> {
  let rows: Awaited<ReturnType<typeof listHolooInvoices>> = [];
  try {
    rows = await listHolooInvoices({
      Type: String(match.type),
      'date.from': match.date,
      'date.to': match.date,
    });
  } catch {
    // Lookup itself failed — fall through to an unresolved conflict marker.
  }

  let candidates = rows.filter((r) => String(r.CustomerErpCode) === match.customererpcode);
  if (candidates.length > 1 && match.total > 0) {
    const byTotal = candidates.filter((r) => Math.round(Number(r.SumPrice) || 0) === match.total);
    if (byTotal.length) candidates = byTotal;
  }

  const marker: SyncMarker =
    candidates.length === 1 && candidates[0].ErpCode
      ? { erpcode: candidates[0].ErpCode, reconciled: true, syncedAt: Date.now() }
      : { conflict: true, syncedAt: Date.now() };

  await setServiceInfo('holoo', markerKey, HOLOO_CONNECTION_ID, marker);
  return marker;
}
