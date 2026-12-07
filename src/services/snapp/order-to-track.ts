import { TrackerModel } from '@/tracking';
import { normalizeTrackerItems } from '@/services/tracking/tracker-items';
import { SnappOrder } from '@/snapp/api/type';
import SnapVariantModel from '@/models/snapp/variants';
import ProductModel from '@/models/catalog/Product';
import { snappLineFinal, snappOrderAmount, snappOrderMoneyToRial } from '@/snapp/utils/price';
import { notifyBaleMarketplacePurchase } from '@/lib/bale';
import {
  scheduleHolooTrackerReturnSync,
  scheduleHolooTrackerSync,
} from '@/services/holoo/sync-invoice';
import { summarizeAttributeValues } from './enrich-items';

type Props = SnappOrder;

function snappTrackerFilter(orderId: number, vendorId?: string) {
  return {
    serviceId: 'snapp',
    orderId: `snp-${orderId}`,
    ...(vendorId ? { vendorId } : {}),
  };
}

export async function snpOrderToTrack(
  { created_at, order_number: id, order_status: status, items: rows, customer }: Props,
  vendorId?: string,
) {
  const trackerFilter = snappTrackerFilter(id, vendorId);
  const exists = await TrackerModel.findOne(trackerFilter);

  if (exists && status === 'CANCELED') {
    const result = await TrackerModel.updateOne(
      { _id: exists._id },
      {
        $set: {
          vendorId,
          orderStatus: 'canceled',
          updatedAt: new Date(),
        },
      },
    );
    scheduleHolooTrackerReturnSync(String(exists._id));
    return result;
  }

  const variants = await SnapVariantModel.find({
    ...(vendorId ? { vendorId } : {}),
    $or: [
      { snpProductId: { $in: rows.map((x) => x.vendor_product_info_id) } },
      { barcode: { $in: rows.map((x) => x.sku) } },
    ],
  });

  const amount = snappOrderAmount(rows);
  const discount = rows.reduce((t, c) => t + snappOrderMoneyToRial(c.discount_amount || 0), 0);

  // Resolve each line's product image AND name from the local catalog (variant
  // barcode = snapp sku) so tracking shows item photos and real product titles
  // instead of blank thumbnails / raw sku codes.
  const skus = rows.map((r) => r.sku).filter((s): s is string => Boolean(s));
  const mediaByBarcode = new Map<string, string>();
  const titleByBarcode = new Map<string, string>();
  if (skus.length) {
    const products = await ProductModel.find(
      { 'variants.barcode': { $in: skus } },
      {
        title: 1,
        'variants.barcode': 1,
        'variants.mediaIds': 1,
        'variants.attributeValues': 1,
      },
    ).lean();
    for (const product of products) {
      for (const variant of product.variants ?? []) {
        if (!variant.barcode) continue;
        if (variant.mediaIds?.[0]) {
          mediaByBarcode.set(variant.barcode, String(variant.mediaIds[0]));
        }
        const summary = summarizeAttributeValues(
          variant.attributeValues as { key: string; value: unknown }[],
        );
        const fullTitle = [product.title, summary].filter(Boolean).join(' — ');
        if (fullTitle) {
          titleByBarcode.set(variant.barcode, fullTitle);
        }
      }
    }
  }

  const items = normalizeTrackerItems(
    rows.map((row) => {
      const { quantity, canceled_quantity, vendor_product_info_id, sku } = row;
      const effectiveQuantity = Math.max(quantity - (canceled_quantity || 0), 0);
      // snappLineFinal is this line's total (ریال — snappOrderAmount sums lines
      // without multiplying by quantity), so divide by the live quantity.
      const lineTotal = snappLineFinal(row);
      // Match by either the Snapp product id OR the sku (the sku equals the site
      // accounting barcode). Previously only snpProductId was matched, so most
      // lines resolved to no variant.
      const variant = variants.find(
        (x) => x.snpProductId === vendor_product_info_id || (sku && x.barcode === sku),
      );
      // Store the SITE barcode (= snapp sku) as serviceVariantId so the Holoo
      // transfer can resolve the product directly. Storing vendor_product_info_id
      // (the previous behaviour) matched neither snpProductId nor barcode in the
      // Holoo lookup, so every Snapp invoice silently failed to transfer.
      const barcode = variant?.barcode || sku || vendor_product_info_id;
      const imageId =
        (sku && mediaByBarcode.get(sku)) || (barcode && mediaByBarcode.get(barcode)) || '';
      // Prefer the catalog product name (resolved by sku/barcode); fall back to
      // the snapp variant displayName, then the raw sku / vendor id.
      const catalogTitle =
        (sku && titleByBarcode.get(sku)) || (barcode && titleByBarcode.get(barcode)) || '';
      return {
        quantity: effectiveQuantity,
        serviceVariantId: `${barcode}`,
        title: catalogTitle || variant?.displayName || sku || vendor_product_info_id,
        unitPrice: effectiveQuantity > 0 ? Math.round(lineTotal / effectiveQuantity) : undefined,
        src: imageId ? `/api/media/${imageId}` : '',
        variantId: variant?.variantId,
      };
    }),
  );

  const result = await TrackerModel.updateOne(
    {
      ...trackerFilter,
    },
    {
      $set: {
        vendorId,
        amount,
        discount,
        items,
        orderStatus: status,
        customerName:
          [customer?.first_name, customer?.last_name].filter(Boolean).join(' ') || undefined,
        customerPhone: customer?.phone || customer?.address?.phone,
        customerPostalCode: customer?.address?.postal_code || undefined,
        customerAddress: customer?.address?.address,
        customerCity: customer?.address?.city,
        customerState: customer?.address?.province,
        customerHouseNumber: customer?.address?.house_number || undefined,
        customerHouseUnit: customer?.address?.house_unit || undefined,
      },
      $setOnInsert: {
        createdAt: new Date(created_at),
      },
    },
    {
      upsert: true,
    },
  );

  if (!exists && status !== 'CANCELED') {
    notifyBaleMarketplacePurchase({
      serviceId: 'snapp',
      orderId: `snp-${id}`,
      vendorId,
      amount,
      discount,
      items,
      customerName:
        [customer?.first_name, customer?.last_name].filter(Boolean).join(' ') || undefined,
      customerPhone: customer?.phone || customer?.address?.phone,
      customerPostalCode: customer?.address?.postal_code || undefined,
      customerAddress: customer?.address?.address,
      customerCity: customer?.address?.city,
      customerState: customer?.address?.province,
      customerHouseNumber: customer?.address?.house_number || undefined,
      customerHouseUnit: customer?.address?.house_unit || undefined,
      createdAt: new Date(created_at),
    }).catch((error) => {
      console.warn('Bale marketplace purchase notification failed', error);
    });
    if (result.upsertedId) {
      scheduleHolooTrackerSync(String(result.upsertedId));
    }
  } else if (!exists && status === 'CANCELED' && result.upsertedId) {
    scheduleHolooTrackerReturnSync(String(result.upsertedId));
  }

  return result;
}
