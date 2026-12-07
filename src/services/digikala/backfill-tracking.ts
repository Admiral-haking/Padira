import DgkOrder from '@/models/digikala/orders';
import { dgkOrderToTrack } from './create-tracker-record';

const DEFAULT_BACKFILL_LIMIT = 5000;

type BackfillResult = {
  scanned: number;
  tracked: number;
  failed: number;
};

type DgkOrderBackfillRow = {
  amount: number;
  vendorId?: string;
  dgkImageUrl: string;
  dgkOrderId: number;
  quantity: number;
  title: string;
  dgkVariantId: number;
  status?: string;
  createdAt?: Date;
};

export async function backfillDgkOrdersToTracking(
  limit = DEFAULT_BACKFILL_LIMIT,
): Promise<BackfillResult> {
  const orders = await DgkOrder.find({}, null, {
    sort: { _id: -1 },
    limit,
  }).lean();

  let tracked = 0;
  let failed = 0;

  for (const order of orders) {
    const row = order as DgkOrderBackfillRow;
    try {
      await dgkOrderToTrack({
        amount: row.amount,
        vendorId: row.vendorId,
        image: row.dgkImageUrl,
        order_id: row.dgkOrderId,
        quantity: row.quantity,
        title: row.title,
        variant_id: row.dgkVariantId,
        orderStatus: row.status,
        date: row.createdAt instanceof Date ? row.createdAt : undefined,
        notifyPurchase: false,
      });
      tracked += 1;
    } catch (error) {
      failed += 1;
      console.error('dgk tracking backfill failed', row.dgkOrderId, error);
    }
  }

  return { scanned: orders.length, tracked, failed };
}
