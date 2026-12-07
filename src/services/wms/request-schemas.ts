import { z } from 'zod';
import {
  nonnegativeWmsQuantitySchema,
  nonzeroWmsQuantitySchema,
  positiveWmsQuantitySchema,
} from '@/services/wms/quantity-schema';

const requiredIdempotencyKeySchema = z.string().trim().min(1);

export const wmsMovementOperationSchema = z.discriminatedUnion('op', [
  z.object({
    op: z.literal('ship'),
    barcode: z.string().trim().min(1),
    quantity: positiveWmsQuantitySchema,
    warehouseCode: z.string().trim().optional(),
    binCode: z.string().trim().min(1),
    lotNo: z.string().trim().optional(),
    note: z.string().trim().optional(),
    idempotencyKey: requiredIdempotencyKeySchema,
  }),
  z.object({
    op: z.literal('adjust'),
    barcode: z.string().trim().min(1),
    quantityDelta: nonzeroWmsQuantitySchema,
    warehouseCode: z.string().trim().optional(),
    binCode: z.string().trim().min(1),
    lotNo: z.string().trim().optional(),
    note: z.string().trim().optional(),
    idempotencyKey: requiredIdempotencyKeySchema,
  }),
  z.object({
    op: z.literal('transfer'),
    barcode: z.string().trim().min(1),
    quantity: positiveWmsQuantitySchema,
    fromBinCode: z.string().trim().min(1),
    toBinCode: z.string().trim().min(1),
    warehouseCode: z.string().trim().optional(),
    lotNo: z.string().trim().optional(),
    note: z.string().trim().optional(),
    idempotencyKey: requiredIdempotencyKeySchema,
  }),
  z.object({ op: z.literal('rollback'), movementId: z.string().trim().min(1) }),
]);

export const wmsReceiveStockSchema = z.object({
  barcode: z.string().trim().min(1),
  quantity: positiveWmsQuantitySchema,
  warehouseCode: z.string().trim().optional(),
  binCode: z.string().trim().min(1),
  batchNo: z.string().trim().optional(),
  lotNo: z.string().trim().optional(),
  serialNo: z.string().trim().optional(),
  ownerCode: z.string().trim().optional(),
  expiresAt: z.string().optional(),
  note: z.string().trim().optional(),
  idempotencyKey: requiredIdempotencyKeySchema,
  source: z.enum(['admin-panel', 'mobile-scan', 'sync-gateway', 'iot', 'api']).optional(),
});

export const wmsBalanceSchema = z
  .object({
    id: z.string().trim().optional(),
    warehouseCode: z.string().optional(),
    binCode: z.string().trim().min(1),
    productId: z.string().trim().min(1),
    variantId: z.string().trim().min(1),
    sku: z.string().optional(),
    barcode: z.string().optional(),
    lotNo: z.string().optional(),
    serialNo: z.string().optional(),
    ownerCode: z.string().optional(),
    expiresAt: z.string().optional(),
    status: z
      .enum(['available', 'reserved', 'blocked', 'damaged', 'qc-hold', 'in-transit'])
      .optional(),
    quantity: nonnegativeWmsQuantitySchema,
    reservedQuantity: nonnegativeWmsQuantitySchema.optional(),
    note: z.string().trim().optional(),
    idempotencyKey: z.string().trim().optional(),
  })
  .superRefine((value, context) => {
    if (value.reservedQuantity !== undefined && value.reservedQuantity > value.quantity) {
      context.addIssue({
        code: 'custom',
        path: ['reservedQuantity'],
        message: 'مقدار رزروشده نمی‌تواند از موجودی فیزیکی بیشتر باشد.',
      });
    }
  });
