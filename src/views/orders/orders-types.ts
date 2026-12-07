import type { ReactNode } from 'react';

export type InvoiceStatus = 'draft' | 'pending' | 'paid' | 'canceled' | 'refunded';

export interface InvoiceLine {
  productId: string | { $oid?: string };
  variantId: string | { $oid?: string };
  productSlug?: string;
  mediaId?: string | { $oid?: string };
  title: string;
  variantSummary?: string;
  priceModel: 'fixed' | 'per_unit';
  unitOfMeasure?: 'unit' | 'pair' | 'kg' | 'g' | 'lb' | 'oz' | 'l' | 'ml';
  qty?: number;
  requestedQty?: number;
  requestedUnit?: string;
  unitPriceBase: number;
  variantOfferAmount?: number;
  unitPriceEffective: number;
  lineTotal: number;
}

export interface Invoice {
  _id: string;
  number: string;
  status: InvoiceStatus;
  progress?: {
    current?: 'in-progress' | 'packaged-posted' | 'order-finished' | string;
    inProgressAt?: string;
    packagedPostedAt?: string;
    packagedPostedTrackingNumber?: string;
    orderFinishedAt?: string;
  };
  lines: InvoiceLine[];
  createdAt?: string;
  updatedAt?: string;
  subtotal: number;
  discountTotal: number;
  shippingTotal: number;
  grandTotal: number;
  shippingPrice: number;
  shippingPaymentMethod?: 'online' | 'on_delivery' | string;
  transportName: string;
  paymentMethod?: string;
  paymentMethodData?: Record<string, unknown> | null;
  appliedOfferCode?: string | null;
  reviewToken?: string;
  reviewStatus?: 'pending' | 'completed' | 'expired';
  reviewExpiresAt?: string;
  addressSnapshot?: {
    fname?: string;
    lname?: string;
    phone?: string;
    state?: string;
    city?: string;
    address?: string;
    postalCode?: string;
  };
}

export interface SiteInfo {
  appName?: string;
  logo?: { thumbId?: string; mobileId?: string; originalId?: string } | null;
}

export interface SummaryCardProps {
  icon: ReactNode;
  color: 'primary' | 'success' | 'warning' | 'info' | 'error';
  title: string;
  value: string;
  helper?: string;
}
