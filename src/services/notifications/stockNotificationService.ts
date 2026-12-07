import { Types } from 'mongoose';
import { connectMongoose } from '@/lib/mongoose';
import { normalizeIranMobile } from '@/utils/iran-mobile';
import { StockNotificationModel } from '@/models/notifications/StockNotification';
import { sendStockNotificationSms } from '@/lib/sms';
import { logErrorLater } from '@/observability/error-log';

export type StockNotificationResult =
  | { ok: true; created: boolean }
  | { ok: false; reason: 'invalid_phone' | 'invalid_product' | 'error' };

export async function requestStockNotification(input: {
  kind?: 'stock' | 'price_drop';
  productId: string;
  productSlug: string;
  productTitle?: string;
  variantId?: string;
  phone: string;
  targetPrice?: number;
  currentPrice?: number;
}): Promise<StockNotificationResult> {
  const phone = normalizeIranMobile(input.phone);
  if (!phone) {
    return { ok: false, reason: 'invalid_phone' };
  }
  if (!input.productId || !Types.ObjectId.isValid(input.productId)) {
    return { ok: false, reason: 'invalid_product' };
  }

  try {
    await connectMongoose();
    const productId = new Types.ObjectId(input.productId);
    const variantId =
      input.variantId && Types.ObjectId.isValid(input.variantId)
        ? new Types.ObjectId(input.variantId)
        : undefined;
    const kind = input.kind === 'price_drop' ? 'price_drop' : 'stock';
    const targetPrice =
      kind === 'price_drop' && Number.isFinite(Number(input.targetPrice))
        ? Math.max(0, Math.floor(Number(input.targetPrice)))
        : undefined;
    const lastKnownPrice =
      kind === 'price_drop' && Number.isFinite(Number(input.currentPrice))
        ? Math.max(0, Math.floor(Number(input.currentPrice)))
        : undefined;

    // Upsert on (productId, variantId, phone, kind): a repeat request re-arms a pending alert
    // rather than erroring or creating duplicates.
    const result = await StockNotificationModel.updateOne(
      { productId, variantId, phone, kind },
      {
        $set: {
          kind,
          productSlug: input.productSlug,
          productTitle: input.productTitle,
          variantId,
          targetPrice,
          lastKnownPrice,
          status: 'pending',
          notifiedAt: null,
          notifiedPrice: null,
        },
      },
      { upsert: true },
    );

    const created = Boolean(result.upsertedCount && result.upsertedCount > 0);
    return { ok: true, created };
  } catch (error) {
    console.error('requestStockNotification failed', error);
    return { ok: false, reason: 'error' };
  }
}

/**
 * Notify everyone with a pending alert for a product that just came back in
 * stock. Sends one SMS per requester, then marks each request `notified` so it
 * never fires twice. Failures are swallowed per-recipient so one bad number
 * doesn't block the rest. Safe to call as a fire-and-forget side effect.
 */
export async function notifyProductRestocked(input: {
  productId: string | Types.ObjectId;
  productTitle?: string;
  productSlug?: string;
}): Promise<{ notified: number }> {
  const productId =
    typeof input.productId === 'string' ? input.productId : input.productId.toString();
  if (!Types.ObjectId.isValid(productId)) {
    return { notified: 0 };
  }

  try {
    await connectMongoose();
    const pending = await StockNotificationModel.find({
      productId: new Types.ObjectId(productId),
      kind: 'stock',
      status: 'pending',
    })
      .select({ phone: 1, productSlug: 1, productTitle: 1 })
      .lean();

    if (pending.length === 0) {
      return { notified: 0 };
    }

    let notified = 0;
    for (const entry of pending) {
      try {
        const sent = await sendStockNotificationSms(entry.phone, {
          title: input.productTitle ?? entry.productTitle ?? '',
          // Keep the legacy variable name usable for existing templates, but
          // send a separator-free product id so templates can build a valid
          // fixed link: http://62.3.41.87/p/%param2%
          slug: productId,
          productId,
          productSlug: input.productSlug ?? entry.productSlug ?? '',
        });
        if (!sent) {
          logErrorLater({
            level: 'warning',
            category: 'inventory',
            source: 'stock-notification.sms',
            message: 'Stock notification SMS was not sent; request kept pending',
            metadata: {
              notificationId: String(entry._id),
              productId,
              productSlug: input.productSlug ?? entry.productSlug ?? '',
              reason: 'sms_not_sent',
            },
          });
          continue;
        }
        await StockNotificationModel.updateOne(
          { _id: entry._id },
          { $set: { status: 'notified', notifiedAt: new Date() } },
        );
        notified += 1;
      } catch (error) {
        console.error('notifyProductRestocked: failed for one recipient', error);
        logErrorLater({
          level: 'error',
          category: 'inventory',
          source: 'stock-notification.sms',
          message: 'Stock notification SMS failed for one recipient',
          error,
          metadata: {
            notificationId: String(entry._id),
            productId,
            productSlug: input.productSlug ?? entry.productSlug ?? '',
          },
        });
      }
    }
    return { notified };
  } catch (error) {
    console.error('notifyProductRestocked failed', error);
    return { notified: 0 };
  }
}

export async function notifyProductPriceDropped(input: {
  productId: string | Types.ObjectId;
  variantId?: string | Types.ObjectId;
  productTitle?: string;
  productSlug?: string;
  currentPrice: number;
}): Promise<{ notified: number }> {
  const productId =
    typeof input.productId === 'string' ? input.productId : input.productId.toString();
  const variantId =
    typeof input.variantId === 'string'
      ? input.variantId
      : input.variantId instanceof Types.ObjectId
        ? input.variantId.toString()
        : undefined;
  const currentPrice = Math.max(0, Math.floor(Number(input.currentPrice) || 0));
  if (!Types.ObjectId.isValid(productId) || currentPrice <= 0) {
    return { notified: 0 };
  }

  try {
    await connectMongoose();
    const query: Record<string, unknown> = {
      productId: new Types.ObjectId(productId),
      kind: 'price_drop',
      status: 'pending',
      targetPrice: { $gt: 0, $gte: currentPrice },
    };
    if (variantId && Types.ObjectId.isValid(variantId)) {
      query.variantId = new Types.ObjectId(variantId);
    }

    const pending = await StockNotificationModel.find(query)
      .select({ phone: 1, productSlug: 1, productTitle: 1, targetPrice: 1 })
      .lean();
    if (!pending.length) {
      return { notified: 0 };
    }

    let notified = 0;
    for (const entry of pending) {
      try {
        const sent = await sendStockNotificationSms(entry.phone, {
          title: input.productTitle ?? entry.productTitle ?? '',
          slug: productId,
          productId,
          productSlug: input.productSlug ?? entry.productSlug ?? '',
          price: String(currentPrice),
          targetPrice: String(Math.max(0, Math.floor(Number(entry.targetPrice) || 0))),
        });
        if (!sent) {
          continue;
        }
        await StockNotificationModel.updateOne(
          { _id: entry._id },
          { $set: { status: 'notified', notifiedAt: new Date(), notifiedPrice: currentPrice } },
        );
        notified += 1;
      } catch (error) {
        console.error('notifyProductPriceDropped: failed for one recipient', error);
      }
    }
    return { notified };
  } catch (error) {
    console.error('notifyProductPriceDropped failed', error);
    return { notified: 0 };
  }
}
