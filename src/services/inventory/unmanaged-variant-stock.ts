import mongoose, { type ClientSession } from 'mongoose';
import ProductModel from '@/models/catalog/Product';
import WmsInventoryBalanceModel from '@/models/wms/WmsInventoryBalance';
import { setVariantBaseQuantity } from '@/services/inventory/variant-inventory-state';

export const WMS_MANAGED_STOCK_EDIT_ERROR =
  'این واریانت توسط WMS مدیریت می‌شود؛ موجودی را از طریق تعدیل مکانی WMS تغییر دهید.';

/**
 * Catalog stock editing is only valid before a variant enters WMS. The WMS
 * existence check, tracking-unit validation and Product write share one
 * transaction so a concurrent first receipt either wins and blocks this edit,
 * or retries after this catalog edit as a normal receipt.
 */
export async function setUnmanagedVariantBaseQuantity(
  variantId: unknown,
  quantity: number,
  options: { session?: ClientSession; reason?: string } = {},
): Promise<number | undefined> {
  const work = async (session: ClientSession) => {
    const managed = await WmsInventoryBalanceModel.exists({ variantId })
      .session(session)
      .lean()
      .exec();
    if (managed) throw new Error(WMS_MANAGED_STOCK_EDIT_ERROR);

    const product = await ProductModel.findOne({ 'variants._id': variantId }, { 'variants.$': 1 })
      .session(session)
      .lean()
      .exec();
    const trackingUnit = product?.variants?.[0]?.inventory?.trackingUnit;
    if (!trackingUnit) return undefined;
    if ((trackingUnit === 'unit' || trackingUnit === 'pair') && !Number.isInteger(quantity)) {
      throw new Error('برای واحد «عدد/جفت»، موجودی اصلی باید عدد صحیح باشد.');
    }

    return setVariantBaseQuantity(variantId, quantity, {
      session,
      enforceReservationFloor: true,
      reason: options.reason ?? 'catalog:manual-stock-set',
    });
  };

  if (options.session) return work(options.session);

  const session = await mongoose.startSession();
  try {
    let result: number | undefined;
    let completed = false;
    await session.withTransaction(async () => {
      result = await work(session);
      completed = true;
    });
    if (!completed) throw new Error('تراکنش ویرایش موجودی بدون نتیجه پایان یافت.');
    return result;
  } finally {
    await session.endSession();
  }
}
