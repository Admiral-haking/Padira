import { z } from 'zod';

const idValue = z.union([z.string(), z.number().int()]).transform((value) => String(value));
const nonNegativeInteger = z.number().int().min(0).max(1_000_000_000_000_000);

export const TapsiProductUpdateItemSchema = z.object({
  id: z.string().trim().min(1).max(200),
  stock: nonNegativeInteger,
  price: nonNegativeInteger,
  specialprice: nonNegativeInteger.optional(),
  referenceCode: z.string().trim().min(1).max(200),
});

export const TapsiProductUpdateRequestSchema = z.object({
  products: z.array(TapsiProductUpdateItemSchema).min(1).max(100),
  confirm: z.literal(true),
});

export const TapsiOrderFilterSchema = z.object({
  pageNumber: z.number().int().min(0).max(100_000).default(0),
  pageSize: z.number().int().min(1).max(100).default(20),
  dateFilterTypeCode: z.number().int().min(0).max(100).optional(),
  orderId: z.string().trim().max(200).optional(),
  orderNumber: z.string().trim().max(200).optional(),
  fromDate: z.string().datetime({ offset: true }).optional(),
  toDate: z.string().datetime({ offset: true }).optional(),
  bundleId: z.string().trim().max(200).optional(),
  shippingStatusType: z.array(z.string().trim().min(1).max(50)).max(30).optional(),
  productId: z.array(z.string().trim().min(1).max(200)).max(100).optional(),
  categoryIds: z.array(z.string().trim().min(1).max(200)).max(100).optional(),
  orderStatusId: z.array(z.string().trim().min(1).max(50)).max(30).optional(),
  deliveryMethod: z.string().trim().max(100).optional(),
});

const TapsiOrderDetailSchema = z
  .object({
    orderId: idValue.optional(),
    orderNumber: z.string().trim().max(200).optional(),
    changeType: z.number().int().optional(),
    createdOnTimestamp: z.string().max(100).optional(),
  })
  .passthrough();

const TapsiWebhookItemSchema = z
  .object({
    requestId: idValue.optional(),
    orderItemId: idValue.optional(),
    orderId: idValue.optional(),
    tapsiShopProductId: idValue.optional(),
    productId: z.string().trim().max(200).optional(),
    quantity: z.number().int().min(0).optional(),
    changeType: z.number().int().optional(),
    createdOnTimestamp: z.string().max(100).optional(),
    finalPrice: z.number().min(0).optional(),
    originalPrice: z.number().min(0).optional(),
  })
  .passthrough();

export const TapsiWebhookPayloadSchema = z.object({
  orderDetail: TapsiOrderDetailSchema,
  items: z.array(TapsiWebhookItemSchema).min(1).max(500),
});

export type TapsiProductUpdateItem = z.infer<typeof TapsiProductUpdateItemSchema>;
export type TapsiOrderFilter = z.infer<typeof TapsiOrderFilterSchema>;
export type TapsiWebhookPayload = z.infer<typeof TapsiWebhookPayloadSchema>;

export type TapsiWebhookEvent = {
  eventName: 'order.created' | 'order.cancelled';
  eventId: string;
  payload: Record<string, unknown>;
};

export function parseTapsiWebhookPayload(input: unknown): TapsiWebhookEvent {
  const parsed = TapsiWebhookPayloadSchema.parse(input);
  const changeType = parsed.orderDetail.changeType ?? parsed.items[0]?.changeType ?? 1;
  const eventName = changeType === 2 ? 'order.cancelled' : 'order.created';
  const itemIdentity = parsed.items
    .map((item) => item.requestId ?? item.orderItemId ?? item.productId ?? '')
    .filter(Boolean)
    .join(',');
  const orderIdentity =
    (parsed.orderDetail.orderId ?? parsed.orderDetail.orderNumber ?? itemIdentity) || 'unknown';
  const eventId = `tapsishop:${orderIdentity}:${changeType}:${itemIdentity || 'items'}`;

  // The webhook includes customer phone, national code, names and address. The
  // ingress only needs order identity and commercial fields; do not persist PII
  // in the generic integration outbox.
  return {
    eventName,
    eventId,
    payload: {
      orderDetail: {
        orderId: parsed.orderDetail.orderId,
        orderNumber: parsed.orderDetail.orderNumber,
        changeType,
        createdOnTimestamp: parsed.orderDetail.createdOnTimestamp,
      },
      items: parsed.items.map((item) => ({
        requestId: item.requestId,
        orderItemId: item.orderItemId,
        orderId: item.orderId ?? parsed.orderDetail.orderId,
        tapsiShopProductId: item.tapsiShopProductId,
        productId: item.productId,
        quantity: item.quantity,
        changeType: item.changeType ?? changeType,
        createdOnTimestamp: item.createdOnTimestamp,
        finalPrice: item.finalPrice,
        originalPrice: item.originalPrice,
      })),
    },
  };
}

export type TapsiProductUpdateResult = {
  sku?: string;
  id?: string;
  status?: boolean;
  messages?: string[];
  currentOriginalPrice?: number | null;
  currentFinalPrice?: number | null;
  currentOnHandQuantity?: number | null;
  referenceCode?: string;
};

export function summarizeTapsiProductUpdate(
  requested: TapsiProductUpdateItem[],
  response: unknown,
) {
  const body = response as {
    success?: boolean;
    data?: { status?: boolean; data?: TapsiProductUpdateResult[] };
  };
  const rows = Array.isArray(body?.data?.data) ? body.data.data : [];
  const results = requested.map((expected) => {
    const observed = rows.find(
      (row) =>
        row.referenceCode === expected.referenceCode ||
        row.sku === expected.id ||
        row.id === expected.id,
    );
    if (!observed) {
      return {
        id: expected.id,
        referenceCode: expected.referenceCode,
        status: 'pending_reconciliation' as const,
        readbackVerified: false,
        expected,
      };
    }
    const expectedFinal = expected.specialprice ?? expected.price;
    const readbackVerified =
      observed.status === true &&
      Number(observed.currentOriginalPrice) === expected.price &&
      Number(observed.currentFinalPrice) === expectedFinal &&
      Number(observed.currentOnHandQuantity) === expected.stock;
    return {
      id: expected.id,
      referenceCode: expected.referenceCode,
      status: readbackVerified
        ? ('verified' as const)
        : observed.status === false
          ? ('failed' as const)
          : ('readback_mismatch' as const),
      readbackVerified,
      expected,
      observed,
      messages: observed.messages ?? [],
    };
  });
  const verified = results.filter((item) => item.readbackVerified).length;
  const pending = results.filter((item) => item.status === 'pending_reconciliation').length;
  const failed = results.filter((item) => item.status === 'failed').length;
  const mismatched = results.filter((item) => item.status === 'readback_mismatch').length;
  return {
    results,
    summary: { total: results.length, verified, pending, failed, mismatched },
    businessStatus:
      verified === results.length
        ? 'verified'
        : verified > 0
          ? 'partial'
          : pending > 0
            ? 'pending_reconciliation'
            : 'failed',
  } as const;
}
