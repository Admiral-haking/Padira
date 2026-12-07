import { ensureAppBaseUrl } from '@/services/payments/paymentCalc';
import { type PaymentTransactionDocument } from '@/models/Payment';
import { type InvoiceDocument } from '@/models/orders/Invoice';
import type { AzkivamItemPayload } from '@/services/payments/paymentTypes';
import { getAzkivamEnv } from '@/services/payments/paymentConfig';
import { isRecord, tomanToRial } from '@/services/payments/paymentUtils';

export function sumAzkivamItems(items: AzkivamItemPayload[]): number {
  return items.reduce((sum, item) => sum + item.amount * item.count, 0);
}

export function normalizeAzkivamMobileNumber(value: string | undefined): string {
  const digits = (value ?? '').replace(/[^\d+]/g, '');
  if (digits.startsWith('+98')) {
    return `0${digits.slice(3)}`;
  }
  if (digits.startsWith('98') && digits.length === 12) {
    return `0${digits.slice(2)}`;
  }
  return digits;
}

export function buildAzkivamItems(invoice: InvoiceDocument): AzkivamItemPayload[] {
  const baseUrl = ensureAppBaseUrl(process.env.APP_BASE_URL).replace(/\/$/, '');
  const s: AzkivamItemPayload[] = [];

  for (const line of invoice.lines ?? []) {
    const count = line.priceModel === 'fixed' ? Math.max(1, Math.floor(line.qty ?? 1)) : 1;
    const lineTotalToman =
      typeof line.lineTotal === 'number' && Number.isFinite(line.lineTotal)
        ? line.lineTotal
        : (line.unitPriceEffective ?? 0) * count;
    const name = line.title.concat(
      ' ',
      line.variantSummary?.replace(/\/ weightGrams: [0-9]+/g, '') || '',
    );
    const url = `${baseUrl}/product/${line.productSlug}`;

    const amountToman = Math.floor(lineTotalToman / count);
    const lineRemainderToman = Math.floor(lineTotalToman) - amountToman * count;

    s.push({
      name,
      count,
      amount: tomanToRial(amountToman),
      url,
    });

    if (lineRemainderToman > 0) {
      s.push({
        name: `${name} - تعدیل مبلغ`,
        count: 1,
        amount: tomanToRial(lineRemainderToman),
        url,
      });
    }
  }

  if (invoice.transportName && invoice.shippingTotal) {
    s.push({
      name: `حمل و نقل‌ (${invoice.transportName})`,
      count: 1,
      amount: tomanToRial(invoice.shippingTotal ?? 0),
      url: `${baseUrl}/cart/`,
    });
  }

  if ((invoice.discountTotal ?? 0) > 0) {
    s.push({
      name: 'تخفیف',
      count: 1,
      amount: -tomanToRial(invoice.discountTotal ?? 0),
      url: `${baseUrl}/cart/`,
    });
  }

  return s;
}

export function buildAzkivamPaymentPayload(
  invoice: InvoiceDocument,
  providerId: number,
  mobileNumber: string,
) {
  const amountRial = tomanToRial(invoice.grandTotal ?? 0);
  const items = buildAzkivamItems(invoice);
  const itemsTotalRial = sumAzkivamItems(items);

  if (itemsTotalRial !== amountRial) {
    throw new Error(`azkivam_items_total_mismatch:${amountRial}:${itemsTotalRial}`);
  }

  return {
    amountRial,
    providerId,
    mobileNumber,
    items,
    requestSnapshot: {
      amount: amountRial,
      provider_id: providerId,
      mobile_number: mobileNumber,
      merchant_id: getAzkivamEnv().merchantId,
      items,
    },
  };
}

export function generateAzkivamProviderId() {
  return Math.floor(Date.now() / 10) * 1000 + Math.floor(Math.random() * 1000);
}

export function resolveAzkivamTicketId(
  transaction: PaymentTransactionDocument,
): string | undefined {
  const meta = isRecord(transaction.meta) ? transaction.meta : {};
  const ticketId = meta.ticketId;
  if (typeof ticketId === 'string' && ticketId.trim().length > 0) {
    return ticketId.trim();
  }
  if (typeof transaction.authority === 'string' && transaction.authority.trim().length > 0) {
    return transaction.authority.trim();
  }
  return undefined;
}
