import { TrackerModel } from '@/tracking';
import { normalizeTrackerItems } from '@/services/tracking/tracker-items';
import { notifyBaleMarketplacePurchase } from '@/lib/bale';
import {
  scheduleHolooTrackerReturnSync,
  scheduleHolooTrackerSync,
} from '@/services/holoo/sync-invoice';
import BslVariantModel, { BslVariant } from '@/models/basalaam/variants';
import { BslOrder } from './orders';

type Props = BslOrder;

function basalaamTrackerFilter(orderId: number, vendorId?: string) {
  return {
    serviceId: 'basalaam',
    orderId: `bsl-${orderId}`,
    ...(vendorId ? { vendorId } : {}),
  };
}

export async function bslOrderToTrack(
  {
    created_at,
    id,
    items: rows,
    post_receipt,
    shipping_method: {
      current: { id: shippingServiceId, title: shippingServiceName },
    },
    total_items_price: amount,
    status,
    order,
  }: Props,
  vendorId?: string,
) {
  const trackerFilter = basalaamTrackerFilter(id, vendorId);
  const exists = await TrackerModel.findOne(trackerFilter);
  const isCanceled = status.id === 3067 || status.id === 3233 || status.id === 6440;

  if (exists && isCanceled) {
    const result = await TrackerModel.updateOne(
      { _id: exists._id },
      {
        $set: {
          vendorId,
          orderStatus: 'canceled',
          progressState: status.title,
          updatedAt: new Date(),
        },
      },
    );
    scheduleHolooTrackerReturnSync(String(exists._id));
    return result;
  }
  const variants = await BslVariantModel.find({
    ...(vendorId ? { vendorId } : {}),
    $or: [
      { bslVariantId: { $in: rows.map((x) => x.variation?.id) } },
      {
        bslVariantId: null,
        bslProductId: { $in: rows.map((x) => x.product.id) },
      },
    ],
  });

  const trackingCode = post_receipt?.tracking_code ?? undefined;
  // Basalam's item `price` semantics (unit vs line total) aren't documented;
  // decide per order by checking which interpretation reproduces the order's
  // own total. With single-quantity lines both agree, so this only matters —
  // and then self-corrects — for multi-quantity lines.
  const sumAsLineTotals = rows.reduce((total, row) => total + (Number(row.price) || 0), 0);
  const sumAsUnitPrices = rows.reduce(
    (total, row) => total + (Number(row.price) || 0) * (Number(row.quantity) || 0),
    0,
  );
  const priceIsLineTotal = Math.abs(sumAsLineTotals - amount) <= Math.abs(sumAsUnitPrices - amount);
  const items = normalizeTrackerItems(
    rows.map(({ quantity, title, price, variation, product: { id: productId, photos } }) => ({
      quantity,
      serviceVariantId: `${variation ? variation.id : productId}`,
      title,
      unitPrice:
        priceIsLineTotal && Number(quantity) > 0
          ? Math.round((Number(price) || 0) / Number(quantity))
          : Number(price) || undefined,
      src: photos?.[0]?.original,
      variantId: variants.find(
        (x: BslVariant) =>
          x.bslProductId === productId && (variation ? x.bslVariantId === variation.id : true),
      )?.variantId,
      trackingCode,
    })),
  );

  if (!exists) {
    const payload = {
      serviceId: 'basalaam',
      orderId: `bsl-${id}`,
      vendorId,
      amount,
      discount: 0,
      shippingServiceName,
      shippingServiceId,
      orderStatus: `${status.id}`,
      progressState: status.title,
      customerName: order?.customer?.recipient?.name,
      customerPhone: order?.customer?.recipient?.mobile,
      customerPostalCode: order?.customer?.recipient?.postal_code,
      customerAddress: order?.customer?.recipient?.postal_address,
      customerCity: order?.customer?.city?.title,
      customerHouseNumber: order?.customer?.recipient?.house_number,
      customerHouseUnit: order?.customer?.recipient?.house_unit,
      items,
      createdAt: new Date(created_at),
    };
    let created;
    try {
      created = await TrackerModel.create(payload);
    } catch (error) {
      const duplicate = (error as { code?: number })?.code === 11000;
      if (!duplicate) throw error;
      const { createdAt: _createdAt, ...updatePayload } = payload;
      await TrackerModel.updateOne(trackerFilter, { $set: updatePayload });
      return TrackerModel.findOne(trackerFilter);
    }
    notifyBaleMarketplacePurchase(created).catch((error) => {
      console.warn('Bale marketplace purchase notification failed', error);
    });
    // Push this marketplace order into Holoo. Fire-and-forget + idempotent; the
    // catch-up sweep re-tries anything that fails here. If we first see the
    // order already canceled, queue the return path instead of a sale post.
    if (created?._id) {
      if (isCanceled) scheduleHolooTrackerReturnSync(String(created._id));
      else scheduleHolooTrackerSync(String(created._id));
    }
    return created;
  }

  await TrackerModel.updateOne(
    { _id: exists._id },
    {
      $set: {
        vendorId,
        amount,
        items,
        shippingServiceName,
        shippingServiceId,
        orderStatus: `${status.id}`,
        progressState: status.title,
        customerName: order?.customer?.recipient?.name,
        customerPhone: order?.customer?.recipient?.mobile,
        customerPostalCode: order?.customer?.recipient?.postal_code,
        customerAddress: order?.customer?.recipient?.postal_address,
        customerCity: order?.customer?.city?.title,
        customerHouseNumber: order?.customer?.recipient?.house_number,
        customerHouseUnit: order?.customer?.recipient?.house_unit,
      },
    },
  );
}
