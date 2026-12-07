import { Types } from 'mongoose';
import type { VariantSchema, AttributeValue } from '@/models/catalog/Product';
import type { InvoiceDocument } from '@/models/orders/Invoice';
import type { OfferValidationLine, OfferType } from '@/services/orders/offerService';
import type {
  InvoiceProgressState,
  InvoiceProgressHistoryEntry,
} from '@/orders/constants/progress';

export interface InvoiceLineInput {
  productId: string;
  variantId: string;
  qty?: number;
  requestedQty?: number;
  requestedUnit?: string;
}

export interface AddressInput {
  fname: string;
  lname: string;
  phone: string;
  state?: string;
  city?: string;
  address?: string;
  postalCode?: string;
}

export type ShippingPaymentMethod = 'online' | 'on_delivery';
export type CampaignAttribution = { campaign?: string; source?: string; medium?: string };

export interface InvoicePricingInput {
  userId?: string;
  checkoutAttemptKey?: string;
  lines: InvoiceLineInput[];
  hasSavedCartRecovery?: boolean;
  transportId: string;
  address: AddressInput;
  offerCode?: string;
  now?: Date;
  shippingPaymentMethod?: ShippingPaymentMethod;
  torobClid?: string;
  attribution?: CampaignAttribution;
}

export interface InvoiceLineSnapshot {
  productId: Types.ObjectId;
  productSlug: string;
  variantId: Types.ObjectId;
  sku: string;
  title: string;
  variantSummary?: string;
  priceModel: 'fixed' | 'per_unit';
  unitOfMeasure?: VariantSchema['price']['unitOfMeasure'];
  qty?: number;
  requestedQty?: number;
  requestedUnit?: string;
  unitPriceBase: number;
  variantOfferAmount?: number;
  unitPriceEffective: number;
  unitCostSnapshot?: number;
  costSnapshotEstimated?: boolean;
  lineTotal: number;
  weightGrams?: number;
  attributesSnapshot?: Record<string, unknown>;
  mediaId?: Types.ObjectId;
}

export interface BuiltLine {
  invoiceLine: InvoiceLineSnapshot;
  offerLine: OfferValidationLine;
  product: ProductLean;
  variant: VariantLean;
}

export type InvoiceCreatePayload = {
  number: string;
  status: InvoiceStatus;
  checkoutAttemptKey?: string;
  inventoryApplicationRequired?: boolean;
  /** Site key of the storefront that took (and priced) this order. */
  site?: string;
  userId: Types.ObjectId;
  lines: InvoiceLineSnapshot[];
  appliedOfferCode?: string;
  appliedOfferType?: OfferType;
  appliedOfferDiscount: number;
  transportId: Types.ObjectId;
  transportName: string;
  shippingPrice: number;
  shippingBreakdown: PricingComputation['shipping']['breakdown'];
  shippingPaymentMethod: ShippingPaymentMethod;
  shippingDeferred: number;
  addressSnapshot: AddressInput;
  subtotal: number;
  discountTotal: number;
  shippingTotal: number;
  grandTotal: number;
  paymentMethod: string;
  paymentMethodData?: Record<string, unknown>;
  pricingContext: {
    productTypeVersions: Record<string, number>;
    transportRowLabel?: string;
    offerSnapshot?: OfferSnapshot;
  };
  torobClid?: string;
  attribution?: CampaignAttribution;
};

export interface PricingComputation {
  lines: InvoiceLineSnapshot[];
  subtotal: number;
  totalWeightGrams: number;
  offer?: {
    code: string;
    type: OfferType;
    discount: number;
    transportFree: boolean;
    snapshot: Record<string, unknown>;
    validation: {
      subtotal: number;
      lineItems: OfferValidationLine[];
      hasSavedCartRecovery?: boolean;
      now: Date;
    };
  };
  shipping: {
    price: number;
    breakdown: { basePrice: number; steps: number; stepPrice: number };
    transportId: Types.ObjectId;
    transportName: string;
    chargedPrice: number;
    deferredPrice: number;
    paymentMethod: ShippingPaymentMethod;
    rowLabel?: string;
    eta?: { minDays: number; maxDays: number; rangeLabel: string; dateLabel: string };
  };
  discountTotal: number;
  shippingTotal: number;
  grandTotal: number;
  productTypeVersions: Record<string, number>;
}

export interface PricingOptions {
  session?: import('mongoose').ClientSession;
}

export type VariantLean = VariantSchema & { _id?: Types.ObjectId | string };

export type ProductLean = {
  _id: Types.ObjectId;
  productTypeId: Types.ObjectId;
  typeVersion: number;
  title: string;
  slug: string;
  description?: string;
  brand?: string;
  attributeValues: AttributeValue[];
  variants: VariantLean[];
  categories: Types.ObjectId[];
  attrs?: Record<string, unknown> | Map<string, unknown>;
};

export type ProductTypeLean = {
  _id: Types.ObjectId;
  attributes?: Array<{ key?: string; label?: string; variant?: boolean }>;
};

export type OfferSnapshot = Record<string, unknown>;

export type InvoiceStatus = InvoiceDocument['status'];

export type InvoiceStatusUpdateResult =
  | { ok: true; invoice: InvoiceDocument }
  | { ok: false; reason: string };

export type InvoiceProgressUpdateResult =
  | { ok: true; invoice: InvoiceDocument }
  | { ok: false; reason: string };

export type PlainInvoiceProgress = {
  current?: InvoiceProgressState;
  inProgressAt?: Date;
  packagedPostedAt?: Date;
  orderFinishedAt?: Date;
  history: InvoiceProgressHistoryEntry[];
  packagedPostedTrackingNumber?: string;
};

export type InvoiceProgressTransitionOptions = {
  trackingCode?: string;
};
