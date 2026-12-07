import type { InvoiceDocument } from '@/models/orders/Invoice';

export type PaymentGateway = 'zarinpal' | 'torob' | 'azkivam' | 'digipay' | 'snapppay' | 'bajetpay';

export interface CreatePaymentInput {
  invoiceId: string;
  userId: string;
  amount: number;
  description?: string;
  email?: string;
  mobile?: string;
  gateway?: PaymentGateway;
  requestKey?: string;
}

export interface CreatePaymentResult {
  gatewayUrl: string;
  authority: string;
  transactionId: string;
}

export interface VerifyInput {
  authority?: string;
  invoiceId: string;
  transactionId: string;
  torobAmountRial?: number;
  digipay?: {
    trackingCode?: string;
    providerId?: string;
    result?: string;
    type?: string;
    amount?: string;
  };
  snapppay?: {
    transactionId?: string;
    state?: string;
    amount?: string;
  };
  bajetpay?: { referenceId?: string };
}

export interface VerifyResult {
  ok: boolean;
  code: number;
  refId?: string;
  message?: string;
}

export type TorobSettleResult =
  | { ok: true; alreadySettled?: boolean }
  | { ok: false; reason: string; code?: number };

export type TorobPayEligibilityResult =
  | { enabled: true; title?: string; description?: string }
  | { enabled: false; reason?: string; title?: string; description?: string };

export type SnappPayMutationResult =
  | { ok: true; transactionId?: string }
  | { ok: false; reason: string; code?: number };

export type SnappPayEligibilityResult =
  | {
      enabled: true;
      title: string;
      description: string;
    }
  | { enabled: false; reason?: string };

export type InvoiceLine = InvoiceDocument['lines'][number];

export type SnappPayInvoiceLine = {
  title: string;
  priceModel: 'fixed' | 'per_unit';
  qty?: number;
  requestedQty?: number;
  unitPriceBase: number;
  unitPriceEffective: number;
  variantOfferAmount?: number;
  lineTotal: number;
  [key: string]: unknown;
};

export type AzkivamItemPayload = {
  name: string;
  count: number;
  amount: number;
  url: string;
};
