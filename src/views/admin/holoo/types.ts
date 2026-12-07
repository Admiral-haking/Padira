export type Status = {
  configured: boolean;
  connected: boolean;
  message: string;
  dbname?: string;
  baseUrl?: string;
};

export type HolooCustomer = {
  Code: string;
  Name: string;
  Mobile?: string;
  Mandeh?: string;
  ErpCode: string;
};

export type HolooProduct = {
  Code: string;
  Name: string;
  Few?: string;
  SellPrice?: string;
  ErpCode: string;
};

export type HolooInvoice = {
  Code: string;
  Type: string;
  CustomerName: string;
  Date: string;
  SumPrice: string;
  ErpCode: string;
};

export type StoreInvoiceLine = {
  title: string;
  qty: number;
  unitPrice: number; // تومان
  lineTotal: number; // تومان
};

export type StoreInvoiceType = 'sale' | 'return' | 'marketplace' | 'marketplace-return';

export type StoreInvoice = {
  id: string;
  type: StoreInvoiceType;
  markerKey: string;
  channel: string; // سایت / دیجی‌کالا پادیرا / ...
  number: string;
  customer: string;
  phone: string;
  amount: number; // تومان (grandTotal)
  shippingTotal: number; // تومان
  discountTotal: number; // تومان
  lines: StoreInvoiceLine[];
  createdAt: string | null;
  paymentMethod: string;
  synced: boolean;
  erpcode: string;
  holooNumber: string;
  syncedAt: number | null;
  skipped: boolean;
  skipReason: string;
  /** Why the last send attempt failed; the row stays in the retry backlog. */
  lastError?: {
    at: number;
    message: string;
    attempts: number;
    holooCode?: string | number;
    /** True when the retry policy gave up; the row needs a human. */
    retryExhausted?: boolean;
    nextAttemptAt?: number;
  };
};

export type StoreInvoiceSummary = {
  total: number;
  synced: number;
  pending: number;
  skipped: number;
  pendingAmount: number;
  pendingSale: number;
  pendingReturn: number;
  pendingMarketplace: number;
  pendingMarketplaceReturn: number;
  oldestPendingAt: string | null;
};

export type HReport = { Code: string; Name: string; Price: string; Few?: number };

export type HGroup = { Name: string; ErpCode: string };

export type ReconcileRow = {
  ref: string;
  barcode: string;
  name: string;
  holooName: string | null;
  status: 'missing' | 'mismatch' | 'ok';
  erpcode: string | null;
  sitePrice: number;
  holooPrice: number | null;
  siteFew: number;
  holooFew: number | null;
  diffs: string[];
};

export type ReconcileSummary = {
  total: number;
  missing: number;
  mismatch: number;
  ok: number;
  holooTotal: number;
};
