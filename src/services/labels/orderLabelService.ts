import { InvoiceModel } from '@/business/model-access/orders/Invoice';
import { connectMongoose } from '@/lib/mongoose';
import { getSiteInfo } from '@/services/settings/settingsService';

/** The shop, as printed in the sender block of a shipping label. */
export type LabelSenderInfo = {
  storeName: string;
  address?: string;
  phone?: string;
  /** Media id for the store logo, rendered through `/api/media/{id}`. */
  logoMediaId?: string;
};

export type OrderLabelLine = {
  title: string;
  variantSummary?: string;
  sku?: string;
  qty: number;
  lineTotal: number;
};

export type OrderLabelRow = {
  orderId: string;
  number: string;
  status: string;
  progressState?: string;
  createdAt?: string;
  recipient: {
    name: string;
    phone: string;
    state?: string;
    city?: string;
    address?: string;
    postalCode?: string;
  };
  lines: OrderLabelLine[];
  itemCount: number;
  transportName?: string;
  trackingNumber?: string;
  /** True when the courier collects the money — printed as a loud banner. */
  payOnDelivery: boolean;
  paymentMethod?: string;
  subtotal: number;
  discountTotal: number;
  shippingTotal: number;
  grandTotal: number;
  weightGrams?: number;
};

export type OrderLabelSearchFilters = {
  q?: string;
  status?: 'all' | 'paid' | 'pending';
  /** Restrict to orders not yet marked posted — the usual packing-bench view. */
  pendingShipmentOnly?: boolean;
  page?: number;
  limit?: number;
};

const MAX_LIMIT = 100;

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function positiveInt(value: number | undefined, fallback: number) {
  return Number.isFinite(value) && value && value > 0 ? Math.floor(value) : fallback;
}

function text(value: unknown): string | undefined {
  const trimmed = typeof value === 'string' ? value.trim() : '';
  return trimmed || undefined;
}

/**
 * Shipping labels are printed at the packing bench where "who pays the courier"
 * decides how the parcel is handed over, so the two on-delivery signals the
 * checkout can set are collapsed into one flag.
 */
function isPayOnDelivery(doc: Record<string, unknown>): boolean {
  const shipping = String(doc.shippingPaymentMethod ?? '');
  const payment = String(doc.paymentMethod ?? '').toLowerCase();
  return shipping === 'on_delivery' || payment.includes('cod') || payment.includes('delivery');
}

function toRow(doc: Record<string, unknown>): OrderLabelRow {
  const address = (doc.addressSnapshot ?? {}) as Record<string, unknown>;
  const progress = (doc.progress ?? {}) as Record<string, unknown>;
  const rawLines = Array.isArray(doc.lines) ? (doc.lines as Record<string, unknown>[]) : [];

  const lines: OrderLabelLine[] = rawLines.map((line) => ({
    title: String(line.title ?? ''),
    variantSummary: text(line.variantSummary),
    sku: text(line.sku),
    qty: Number(line.qty ?? line.requestedQty ?? 0) || 0,
    lineTotal: Number(line.lineTotal ?? 0) || 0,
  }));

  const weightGrams = rawLines.reduce((sum, line) => {
    const grams = Number(line.weightGrams ?? 0);
    const qty = Number(line.qty ?? 0) || 0;
    return sum + (Number.isFinite(grams) ? grams * Math.max(1, qty) : 0);
  }, 0);

  return {
    orderId: String(doc._id ?? ''),
    number: String(doc.number ?? ''),
    status: String(doc.status ?? ''),
    progressState: text(progress.current),
    createdAt: doc.createdAt ? new Date(doc.createdAt as string).toISOString() : undefined,
    recipient: {
      name: [text(address.fname), text(address.lname)].filter(Boolean).join(' '),
      phone: String(address.phone ?? ''),
      state: text(address.state),
      city: text(address.city),
      address: text(address.address),
      postalCode: text(address.postalCode),
    },
    lines,
    itemCount: lines.reduce((sum, line) => sum + line.qty, 0),
    transportName: text(doc.transportName),
    trackingNumber: text(progress.packagedPostedTrackingNumber),
    payOnDelivery: isPayOnDelivery(doc),
    paymentMethod: text(doc.paymentMethod),
    subtotal: Number(doc.subtotal ?? 0) || 0,
    discountTotal: Number(doc.discountTotal ?? 0) || 0,
    shippingTotal: Number(doc.shippingTotal ?? 0) || 0,
    grandTotal: Number(doc.grandTotal ?? 0) || 0,
    weightGrams: weightGrams > 0 ? Math.round(weightGrams) : undefined,
  };
}

/** Orders ready to have a parcel label printed. */
export async function searchOrderLabels(filters: OrderLabelSearchFilters = {}) {
  await connectMongoose();

  const page = positiveInt(filters.page, 1);
  const limit = Math.min(positiveInt(filters.limit, 25), MAX_LIMIT);

  const conditions: Record<string, unknown>[] = [];

  // Drafts and cancelled orders never ship, so they are never offered here.
  if (filters.status === 'paid') conditions.push({ status: 'paid' });
  else if (filters.status === 'pending') conditions.push({ status: 'pending' });
  else conditions.push({ status: { $in: ['paid', 'pending'] } });

  if (filters.pendingShipmentOnly) {
    conditions.push({
      $or: [{ 'progress.current': { $exists: false } }, { 'progress.current': 'in-progress' }],
    });
  }

  const q = filters.q?.trim();
  if (q) {
    const safe = escapeRegex(q);
    conditions.push({
      $or: [
        { number: { $regex: safe, $options: 'i' } },
        { 'addressSnapshot.fname': { $regex: safe, $options: 'i' } },
        { 'addressSnapshot.lname': { $regex: safe, $options: 'i' } },
        { 'addressSnapshot.phone': { $regex: safe, $options: 'i' } },
        { 'addressSnapshot.city': { $regex: safe, $options: 'i' } },
        { 'progress.packagedPostedTrackingNumber': { $regex: safe, $options: 'i' } },
      ],
    });
  }

  const filter = conditions.length > 1 ? { $and: conditions } : (conditions[0] ?? {});

  const [total, docs] = await Promise.all([
    InvoiceModel.countDocuments(filter).exec(),
    InvoiceModel.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean()
      .exec(),
  ]);

  return {
    items: (docs as Record<string, unknown>[]).map(toRow),
    total,
    page,
    limit,
  };
}

/** A single order by id or order number, for the scanner station. */
export async function getOrderLabel(key: string): Promise<OrderLabelRow | null> {
  await connectMongoose();

  const trimmed = key.trim();
  if (!trimmed) return null;

  const doc = await InvoiceModel.findOne({
    $or: [
      { number: trimmed },
      { 'progress.packagedPostedTrackingNumber': trimmed },
      ...(/^[0-9a-fA-F]{24}$/.test(trimmed) ? [{ _id: trimmed }] : []),
    ],
  })
    .lean()
    .exec();

  return doc ? toRow(doc as Record<string, unknown>) : null;
}

/**
 * Sender block, read from the store's own site settings so the label always
 * matches what the shop publishes rather than a value re-typed per print.
 */
export async function getLabelSenderInfo(): Promise<LabelSenderInfo> {
  const info = (await getSiteInfo()) as Record<string, unknown> | null;
  if (!info) return { storeName: '' };

  const addresses = Array.isArray(info.addresses)
    ? (info.addresses as Record<string, unknown>[])
    : [];
  const phones = Array.isArray(info.phones) ? (info.phones as Record<string, unknown>[]) : [];
  const logo = (info.logo ?? {}) as Record<string, unknown>;
  const logoId = logo.originalId ?? logo.mobileId ?? logo.thumbId;

  return {
    storeName: String(info.appName ?? ''),
    address: text(addresses[0]?.address),
    phone: text(phones[0]?.number),
    logoMediaId: logoId ? String(logoId) : undefined,
  };
}
