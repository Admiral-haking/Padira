import SnpOrder from '@/models/snapp/orders';

export async function listSnappShipments(vendorId: string, orderIds: number[]) {
  const rows = await SnpOrder.find(
    { vendorId, snpOrderId: { $in: orderIds } },
    { snpOrderId: 1, trackingCode: 1, shippingCarrier: 1, shipmentStatus: 1, shippedAt: 1 },
  ).lean();
  return Object.fromEntries(
    rows.map((row) => [
      String(row.snpOrderId),
      {
        trackingCode: row.trackingCode,
        shippingCarrier: row.shippingCarrier,
        shipmentStatus: row.shipmentStatus,
        shippedAt: row.shippedAt,
      },
    ]),
  );
}

export async function markSnappOrderShipped(input: {
  vendorId: string;
  orderId: number;
  trackingCode: string;
  shippingCarrier: string;
}) {
  const { vendorId, orderId, trackingCode, shippingCarrier } = input;
  const lines = await SnpOrder.find({ vendorId, snpOrderId: orderId }).lean();
  if (!lines.length) throw Object.assign(new Error('سفارش در سیستم پیدا نشد'), { status: 404 });
  const results = [];
  for (const line of lines) {
    if (
      line.shipmentStatus === 'shipped' &&
      line.trackingCode === trackingCode &&
      line.shippingCarrier === shippingCarrier
    ) {
      results.push({ id: String(line._id), duplicate: true });
      continue;
    }
    const now = new Date();
    await SnpOrder.updateOne(
      { _id: line._id },
      {
        $set: {
          shipmentStatus: 'shipped',
          trackingCode,
          shippingCarrier,
          shippedAt: now,
          shipmentSource: 'admin',
        },
      },
    );
    results.push({
      id: String(line._id),
      duplicate: false,
      inventory: 'deducted_on_order_confirmation',
    });
  }
  return { ok: true, orderId, trackingCode, shippingCarrier, results };
}
