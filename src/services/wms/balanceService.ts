import mongoose, { Types } from 'mongoose';
import { connectMongoose } from '@/lib/mongoose';
import {
  computeExpectedInventoryMongoExpression,
  hasSupportedInventoryPrecision,
  inventoryQuantitiesEqual,
  normalizeInventoryQuantity,
  roundInventoryQuantity,
} from '@/lib/inventory-state';
import WmsInventoryBalanceModel, {
  ensureWmsInventoryBalanceIndexes,
} from '@/models/wms/WmsInventoryBalance';
import { ensureWmsMovementIndexes } from '@/models/wms/WmsMovement';
import {
  applyMovement,
  type BalanceStatus,
  type MovementSource,
} from '@/services/wms/inventoryEngine';

export type BalanceFilters = {
  q?: string;
  status?: string;
  warehouseCode?: string;
  binCode?: string;
  ownerCode?: string;
  page?: number;
  limit?: number;
};

class BalanceChangedConcurrentlyError extends Error {}

function isDuplicateKeyError(error: unknown) {
  return Boolean(error && typeof error === 'object' && (error as { code?: number }).code === 11000);
}

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function listBalances(filters: BalanceFilters = {}) {
  await connectMongoose();

  const page = Math.max(Math.floor(filters.page ?? 1), 1);
  const limit = Math.min(Math.max(Math.floor(filters.limit ?? 30), 1), 100);
  const match: Record<string, unknown> = {};
  if (filters.status && filters.status !== 'all') match.status = filters.status;
  if (filters.warehouseCode) match.warehouseCode = filters.warehouseCode;
  if (filters.binCode) match.binCode = filters.binCode;
  if (filters.ownerCode) match.ownerCode = filters.ownerCode;
  if (filters.q?.trim()) {
    const q = escapeRegex(filters.q.trim());
    match.$or = [
      { sku: { $regex: q, $options: 'i' } },
      { barcode: { $regex: q, $options: 'i' } },
      { binCode: { $regex: q, $options: 'i' } },
      { lotNo: { $regex: q, $options: 'i' } },
      { serialNo: { $regex: q, $options: 'i' } },
      { ownerCode: { $regex: q, $options: 'i' } },
    ];
  }

  const [items, total] = await Promise.all([
    WmsInventoryBalanceModel.aggregate([
      { $match: match },
      { $sort: { warehouseCode: 1, binCode: 1, expiresAt: 1, updatedAt: -1 } },
      { $skip: (page - 1) * limit },
      { $limit: limit },
      {
        $lookup: {
          from: 'products',
          localField: 'productId',
          foreignField: '_id',
          as: 'product',
        },
      },
      { $unwind: { path: '$product', preserveNullAndEmptyArrays: true } },
      {
        $project: {
          _id: { $toString: '$_id' },
          warehouseCode: 1,
          binCode: 1,
          productId: { $toString: '$productId' },
          variantId: { $toString: '$variantId' },
          title: '$product.title',
          sku: 1,
          barcode: 1,
          lotNo: 1,
          serialNo: 1,
          ownerCode: 1,
          expiresAt: 1,
          status: 1,
          quantity: 1,
          reservedQuantity: 1,
          availableQuantity: computeExpectedInventoryMongoExpression(
            '$quantity',
            '$reservedQuantity',
          ),
          updatedAt: 1,
        },
      },
    ]).exec(),
    WmsInventoryBalanceModel.countDocuments(match).exec(),
  ]);

  return { items, total, page, limit };
}

export async function upsertBalance(input: {
  id?: string;
  warehouseCode?: string;
  binCode: string;
  productId: string;
  variantId: string;
  sku?: string;
  barcode?: string;
  lotNo?: string;
  serialNo?: string;
  ownerCode?: string;
  expiresAt?: string;
  status?: 'available' | 'reserved' | 'blocked' | 'damaged' | 'qc-hold' | 'in-transit';
  quantity: number;
  reservedQuantity?: number;
  actorId?: string;
  source?: MovementSource;
  note?: string;
  idempotencyKey?: string;
}) {
  await connectMongoose();
  await Promise.all([ensureWmsInventoryBalanceIndexes(), ensureWmsMovementIndexes()]);
  if (!Types.ObjectId.isValid(input.productId) || !Types.ObjectId.isValid(input.variantId)) {
    throw new Error('شناسه کالا یا واریانت معتبر نیست.');
  }
  const binCode = input.binCode?.trim();
  if (!binCode) throw new Error('کد مکان انبار الزامی است.');
  if (input.id && !Types.ObjectId.isValid(input.id)) {
    throw new Error('شناسه موجودی مکانی معتبر نیست.');
  }
  if (
    !hasSupportedInventoryPrecision(input.quantity) ||
    input.quantity < 0 ||
    (input.reservedQuantity !== undefined &&
      (!hasSupportedInventoryPrecision(input.reservedQuantity) || input.reservedQuantity < 0))
  ) {
    throw new Error('موجودی باید نامنفی و حداکثر دارای سه رقم اعشار باشد.');
  }

  const quantity = normalizeInventoryQuantity(input.quantity);
  const requestedReserved =
    input.reservedQuantity === undefined
      ? undefined
      : normalizeInventoryQuantity(input.reservedQuantity);
  if (requestedReserved !== undefined && requestedReserved > quantity) {
    throw new Error('مقدار رزروشده نمی‌تواند از موجودی فیزیکی بیشتر باشد.');
  }

  const identity = {
    warehouseCode: input.warehouseCode?.trim() || 'MAIN',
    binCode,
    variantId: new Types.ObjectId(input.variantId),
    lotNo: input.lotNo?.trim() || null,
    serialNo: input.serialNo?.trim() || null,
    ownerCode: input.ownerCode?.trim() || 'OWN',
    status: (input.status ?? 'available') as BalanceStatus,
  };
  const physicalIdentity = {
    warehouseCode: identity.warehouseCode,
    binCode: identity.binCode,
    variantId: identity.variantId,
    lotNo: identity.lotNo,
    serialNo: identity.serialNo,
    ownerCode: identity.ownerCode,
  };
  const expiresAt = input.expiresAt ? new Date(input.expiresAt) : undefined;
  if (expiresAt && Number.isNaN(expiresAt.getTime())) throw new Error('تاریخ انقضا معتبر نیست.');

  // A direct balance editor must never fabricate or erase lifecycle-owned
  // reservations. Existing reservedQuantity is read and preserved in the same
  // transaction; callers can only echo the current value.
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const session = await mongoose.startSession();
    try {
      let result: any;
      await session.withTransaction(async () => {
        const existing = input.id
          ? await WmsInventoryBalanceModel.findById(input.id).session(session).lean().exec()
          : await WmsInventoryBalanceModel.findOne(identity).session(session).lean().exec();

        if (input.id) {
          if (!existing) throw new Error('موجودی مکانی پیدا نشد.');
          const immutableIdentityMatches =
            existing.warehouseCode === identity.warehouseCode &&
            existing.binCode === identity.binCode &&
            String(existing.variantId) === String(identity.variantId) &&
            (existing.lotNo ?? null) === identity.lotNo &&
            (existing.serialNo ?? null) === identity.serialNo &&
            (existing.ownerCode ?? 'OWN') === identity.ownerCode &&
            existing.status === identity.status;
          if (!immutableIdentityMatches) {
            throw new Error(
              'هویت و وضعیت موجودی مکانی مستقیماً قابل تغییر نیست؛ از انتقال/تعدیل ممیزی‌شده استفاده کنید.',
            );
          }
        } else if (!existing) {
          const conflictingStatus = await WmsInventoryBalanceModel.findOne(physicalIdentity)
            .session(session)
            .lean()
            .exec();
          if (conflictingStatus) {
            throw new Error(
              'تغییر مستقیم وضعیت موجودی مجاز نیست؛ این مکان برای کالا با وضعیت دیگری موجود است.',
            );
          }
        }

        const currentReserved = normalizeInventoryQuantity(existing?.reservedQuantity);
        if (
          requestedReserved !== undefined &&
          !inventoryQuantitiesEqual(requestedReserved, currentReserved)
        ) {
          throw new Error('مقدار رزروشده فقط از طریق چرخه رزرو/آزادسازی WMS قابل تغییر است.');
        }
        if (currentReserved > quantity) {
          throw new Error('موجودی فیزیکی جدید از مقدار رزروشده فعال کمتر است.');
        }

        if (!existing && requestedReserved && requestedReserved > 0) {
          throw new Error('رزرو اولیه باید از طریق چرخه رزرو WMS ایجاد شود.');
        }
        if (!existing && quantity === 0) {
          throw new Error('ایجاد موجودی مکانی با مقدار صفر مجاز نیست.');
        }

        const currentQuantity = normalizeInventoryQuantity(existing?.quantity);
        const delta = roundInventoryQuantity(quantity - currentQuantity);
        let movement: Awaited<ReturnType<typeof applyMovement>> | undefined;
        if (delta !== 0) {
          movement = await applyMovement({
            type: 'adjustment',
            quantityDelta: delta,
            variantId: input.variantId,
            warehouseCode: identity.warehouseCode,
            binCode: identity.binCode,
            status: identity.status,
            lotNo: identity.lotNo ?? undefined,
            serialNo: identity.serialNo ?? undefined,
            ownerCode: identity.ownerCode,
            expiresAt,
            actorId: input.actorId,
            source: input.source ?? 'admin-panel',
            note: input.note ?? `تنظیم موجودی مکانی روی ${quantity}`,
            idempotencyKey: input.idempotencyKey?.trim() || undefined,
            session,
          });
          if (movement.productId !== input.productId) {
            throw new Error('شناسه محصول با واریانت انتخاب‌شده مطابقت ندارد.');
          }
        } else if (existing && String(existing.productId) !== input.productId) {
          throw new Error('شناسه محصول با موجودی مکانی مطابقت ندارد.');
        }

        result = await WmsInventoryBalanceModel.findOneAndUpdate(
          identity,
          {
            $set: {
              productId: new Types.ObjectId(input.productId),
              ...(movement?.sku || input.sku?.trim()
                ? { sku: movement?.sku ?? input.sku?.trim() }
                : {}),
              ...(movement?.barcode || input.barcode?.trim()
                ? { barcode: movement?.barcode ?? input.barcode?.trim() }
                : {}),
              ...(expiresAt ? { expiresAt } : {}),
            },
          },
          { new: true, session },
        )
          .lean()
          .exec();
        if (
          !result ||
          !inventoryQuantitiesEqual(result.quantity, quantity) ||
          !inventoryQuantitiesEqual(result.reservedQuantity, currentReserved)
        ) {
          throw new BalanceChangedConcurrentlyError('موجودی یا رزرو هم‌زمان تغییر کرده است.');
        }
      });
      if (!result) throw new Error('تراکنش ثبت موجودی مکانی بدون نتیجه پایان یافت.');
      return result;
    } catch (error) {
      if (
        (error instanceof BalanceChangedConcurrentlyError || isDuplicateKeyError(error)) &&
        attempt < 2
      ) {
        continue;
      }
      throw error;
    } finally {
      await session.endSession();
    }
  }

  throw new Error('موجودی مکانی به علت تغییر هم‌زمان ذخیره نشد؛ دوباره تلاش کنید.');
}

/**
 * Delete an empty/unreserved balance. Positive physical stock is first reduced
 * through the normal movement engine in the same transaction, keeping Product
 * base quantity and the immutable WMS audit ledger consistent.
 */
export async function deleteBalance(input: {
  id: string;
  actorId?: string;
  source?: MovementSource;
  note?: string;
  idempotencyKey?: string;
}) {
  await connectMongoose();
  await Promise.all([ensureWmsInventoryBalanceIndexes(), ensureWmsMovementIndexes()]);
  if (!Types.ObjectId.isValid(input.id)) throw new Error('شناسه موجودی مکانی معتبر نیست.');

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const session = await mongoose.startSession();
    try {
      let deleted: any = null;
      await session.withTransaction(async () => {
        const existing = await WmsInventoryBalanceModel.findById(input.id)
          .session(session)
          .lean()
          .exec();
        if (!existing) return;

        const reservedQuantity = normalizeInventoryQuantity(existing.reservedQuantity);
        if (reservedQuantity > 0) {
          throw new Error('حذف موجودی مکانی دارای رزرو فعال مجاز نیست؛ ابتدا رزرو را آزاد کنید.');
        }
        const quantity = normalizeInventoryQuantity(existing.quantity);
        if (quantity > 0) {
          await applyMovement({
            type: 'adjustment',
            quantityDelta: -quantity,
            variantId: String(existing.variantId),
            warehouseCode: existing.warehouseCode,
            binCode: existing.binCode,
            status: existing.status,
            lotNo: existing.lotNo ?? undefined,
            serialNo: existing.serialNo ?? undefined,
            ownerCode: existing.ownerCode ?? undefined,
            actorId: input.actorId,
            source: input.source ?? 'api',
            note: input.note ?? 'حذف ممیزی‌شده موجودی مکانی',
            idempotencyKey: input.idempotencyKey?.trim() || undefined,
            session,
          });
        }

        deleted = await WmsInventoryBalanceModel.findOneAndDelete(
          {
            _id: existing._id,
            $expr: {
              $and: [
                { $eq: [{ $round: [{ $ifNull: ['$quantity', 0] }, 3] }, 0] },
                { $eq: [{ $round: [{ $ifNull: ['$reservedQuantity', 0] }, 3] }, 0] },
              ],
            },
          },
          { session },
        )
          .lean()
          .exec();
        if (!deleted) {
          throw new BalanceChangedConcurrentlyError('موجودی یا رزرو هم‌زمان تغییر کرده است.');
        }
      });
      return deleted;
    } catch (error) {
      if (error instanceof BalanceChangedConcurrentlyError && attempt < 2) continue;
      throw error;
    } finally {
      await session.endSession();
    }
  }

  throw new Error('حذف موجودی مکانی به علت تغییر هم‌زمان انجام نشد؛ دوباره تلاش کنید.');
}
