import { TrackerModel } from '@/tracking';
import { normalizeTrackerItems } from '@/services/tracking/tracker-items';
import { notifyBaleMarketplacePurchase } from '@/lib/bale';
import {
  scheduleHolooTrackerReturnSync,
  scheduleHolooTrackerSync,
} from '@/services/holoo/sync-invoice';
import DgkVariantModel from '@/models/digikala/variants';

type Props = {
  vendorId?: string;
  order_id: number;
  variant_id: number;
  title: string;
  image: string;
  quantity: number;
  amount: number;
  discount?: number;
  url?: string;
  trackingCode?: string;
  shipmentName?: string;
  shipmentType?: string;
  orderStatus?: string;
  date?: Date;
  notifyPurchase?: boolean;
};

function dgkTrackerFilter(orderId: number, vendorId?: string) {
  return {
    serviceId: 'dgk',
    orderId: `dgk-${orderId}`,
    ...(vendorId ? { vendorId } : {}),
  };
}

export async function dgkOrderToTrack({
  vendorId,
  image,
  order_id,
  quantity,
  title,
  variant_id,
  amount,
  discount,
  url,
  trackingCode,
  shipmentName,
  shipmentType,
  orderStatus,
  date,
  notifyPurchase = true,
}: Props) {
  const trackerFilter = dgkTrackerFilter(order_id, vendorId);
  const exists = await TrackerModel.findOne(trackerFilter);
  const variant = await DgkVariantModel.findOne({
    ...(vendorId ? { vendorId } : {}),
    dgkVariantId: variant_id,
  });
  const incomingItem = {
    quantity,
    serviceVariantId: `${variant_id}`,
    title,
    // Each call carries ONE order item, so amount is this line's total.
    unitPrice: quantity > 0 ? Math.round(amount / quantity) : undefined,
    src: image,
    variantId: variant?.variantId,
    url,
    trackingCode,
  };
  const normalizedOrderStatus = String(orderStatus || '')
    .trim()
    .toLowerCase();
  const isCanceled =
    normalizedOrderStatus === 'canceled' ||
    normalizedOrderStatus === 'cancelled' ||
    normalizedOrderStatus === 'refunded' ||
    normalizedOrderStatus === 'returned';

  if (!exists) {
    const createPayload = {
      serviceId: 'dgk',
      orderId: `dgk-${order_id}`,
      vendorId,
      amount,
      discount: discount || 0,
      shippingServiceName: shipmentName,
      shippingServiceId: shipmentType,
      orderStatus,
      items: normalizeTrackerItems([incomingItem]),
      createdAt: date,
    };
    let created;
    try {
      created = await TrackerModel.create(createPayload);
    } catch (error) {
      const duplicate = (error as { code?: number })?.code === 11000;
      if (!duplicate) throw error;
      return dgkOrderToTrack({
        vendorId,
        image,
        order_id,
        quantity,
        title,
        variant_id,
        amount,
        discount,
        url,
        trackingCode,
        shipmentName,
        shipmentType,
        orderStatus,
        date,
        notifyPurchase: false,
      });
    }
    if (notifyPurchase) {
      notifyBaleMarketplacePurchase(created).catch((error) => {
        console.warn('Bale marketplace purchase notification failed', error);
      });
    }
    // Push this marketplace order into Holoo. Fire-and-forget + idempotent; the
    // catch-up sweep re-tries anything that fails here.
    if (created?._id) {
      if (isCanceled) scheduleHolooTrackerReturnSync(String(created._id));
      else scheduleHolooTrackerSync(String(created._id));
    }
    return created;
  }

  const items = normalizeTrackerItems(exists.items as never);

  const i = items.findIndex((x) => x.serviceVariantId === `${variant_id}`);

  if (i < 0) {
    items.push(...normalizeTrackerItems([incomingItem]));
  } else {
    const normalizedIncoming = normalizeTrackerItems([incomingItem])[0];
    items[i] = {
      ...items[i],
      quantity: normalizedIncoming?.quantity ?? 0,
      unitPrice: normalizedIncoming?.unitPrice ?? items[i].unitPrice,
      serviceVariantId: `${variant_id}`,
      title,
      src: image,
      variantId: variant?.variantId || items[i].variantId,
      url: url || items[i].url,
      trackingCode,
    };
  }

  await TrackerModel.updateOne(
    { _id: exists._id },
    {
      $set: {
        vendorId,
        amount,
        discount: discount || exists.discount,
        items,
        shippingServiceName: exists.shippingServiceName || shipmentName,
        shippingServiceId: exists.shippingServiceId || shipmentType,
        orderStatus: orderStatus || exists.orderStatus,
      },
    },
  );
  if (isCanceled) {
    scheduleHolooTrackerReturnSync(String(exists._id));
  }
}
