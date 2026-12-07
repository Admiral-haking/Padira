import { type InvoiceDocument } from '@/models/orders/Invoice';

import type { HolooInvoiceDetailInput } from '@/holoo/types';
import { resolveProductErpCode } from './sync-invoice-resolvers';
import { toRial, type SyncMarker } from './sync-invoice-helpers';

export type ResyncMarker = SyncMarker & {
  /** How many times this invoice has been corrected (re-posted). */
  resyncGen?: number;
  /** ErpCode of the previous sale document we reversed. */
  supersededErpcode?: string;
};

/**
 * Build the Holoo sale lines (in ریال) for a site invoice. Shared by the sale
 * sync and the resync so both stay in lockstep on pricing (toman→rial).
 * Returns `{ skip }` when a line's product can't be mapped.
 */
export async function buildSiteInvoiceLines(
  invoice: InvoiceDocument,
  note: string,
): Promise<
  | {
      detailinfo: HolooInvoiceDetailInput[];
      goodsSum: number;
      shippingTotal: number;
      discount: number;
      totalSum: number;
    }
  | { skip: string[] }
> {
  const detailinfo: HolooInvoiceDetailInput[] = [];
  const missing: string[] = [];
  let goodsSum = 0;

  for (const line of invoice.lines) {
    const res = await resolveProductErpCode(line.sku, {
      name: line.variantSummary ? `${line.title} - ${line.variantSummary}` : line.title,
      price: line.unitPriceEffective,
    });
    if ('skip' in res) {
      missing.push(`${line.sku} (${res.skip})`);
      continue;
    }
    const few = line.qty ?? line.requestedQty ?? 1;
    const price = toRial(line.unitPriceEffective); // تومان → ریال
    goodsSum += price * few;
    detailinfo.push({
      id: String(line.variantId),
      ProductErpCode: res.erpcode,
      few,
      price,
      Comment: note,
    });
  }

  if (missing.length) return { skip: missing };

  const shippingErp = process.env.HOLOO_SHIPPING_PRODUCT_ERPCODE?.trim();
  const shippingTotal = toRial(invoice.shippingTotal || 0); // تومان → ریال
  let totalSum = goodsSum;
  if (shippingErp && shippingTotal > 0) {
    detailinfo.push({ id: 'shipping', ProductErpCode: shippingErp, few: 1, price: shippingTotal });
    totalSum += shippingTotal;
  }

  const discount = toRial(invoice.discountTotal || 0); // تومان → ریال
  return { detailinfo, goodsSum, shippingTotal, discount, totalSum };
}
