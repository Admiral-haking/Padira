import { SbsOrderLineReconciliationModel } from '@/models/digikala/SbsOrderLineReconciliation';

export async function listSbsReconciliation(input: {
  status?: 'pending' | 'resolved' | 'ambiguous' | 'failed';
  vendorId?: string;
  limit: number;
}) {
  const filter = {
    ...(input.status ? { status: input.status } : {}),
    ...(input.vendorId ? { vendorId: input.vendorId } : {}),
  };
  const [items, counts] = await Promise.all([
    SbsOrderLineReconciliationModel.find(filter)
      .sort({ lastAttemptAt: -1 })
      .limit(input.limit)
      .lean(),
    SbsOrderLineReconciliationModel.aggregate([
      { $match: filter },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
  ]);
  return { items, counts: Object.fromEntries(counts.map((row) => [row._id, row.count])) };
}

export async function markSbsLinePending(input: {
  vendorId: string;
  orderId: number;
  activeOrderItemId: number;
  shipmentId?: number;
  variantId?: number;
  metadata?: unknown;
}) {
  return SbsOrderLineReconciliationModel.findOneAndUpdate(
    {
      vendorId: input.vendorId,
      orderId: input.orderId,
      activeOrderItemId: input.activeOrderItemId,
    },
    {
      $set: {
        status: 'pending',
        ...(input.shipmentId !== undefined ? { shipmentId: input.shipmentId } : {}),
        ...(input.variantId !== undefined ? { variantId: input.variantId } : {}),
        ...(input.metadata !== undefined ? { metadata: input.metadata } : {}),
        lastAttemptAt: new Date(),
      },
      $inc: { attempts: 1 },
      $unset: { resolvedAt: 1, lastError: 1 },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  ).lean();
}

export async function markSbsLineResolved(input: {
  vendorId: string;
  orderId: number;
  activeOrderItemId: number;
}) {
  await SbsOrderLineReconciliationModel.updateOne(
    {
      vendorId: input.vendorId,
      orderId: input.orderId,
      activeOrderItemId: input.activeOrderItemId,
    },
    { $set: { status: 'resolved', resolvedAt: new Date(), lastAttemptAt: new Date() } },
  );
}
