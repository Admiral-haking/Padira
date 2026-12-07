import { NextRequest, NextResponse } from 'next/server';
import { Types } from 'mongoose';
import { z } from 'zod';

import { HttpError, requirePermission } from '@/lib/auth';
import { jsonError } from '@/lib/http';
import { connectMongoose } from '@/lib/mongoose';
import { actorFromUser, logAuditLater, requestContext } from '@/observability/audit-log';
import MarketplaceInventoryMovementModel from '@/business/model-access/inventory/MarketplaceInventoryMovement';
import DgkOrderModel from '@/business/model-access/digikala/orders';
import SnpOrderModel from '@/business/model-access/snapp/orders';
import BslOrderModel from '@/business/model-access/basalaam/orders';
import {
  applyMarketplaceInventoryMovement,
  buildMarketplaceInventoryCompensation,
} from '@/services/inventory/marketplace-order-movement';

export const runtime = 'nodejs';

const inputSchema = z.object({ movementId: z.string().trim().refine(Types.ObjectId.isValid) });

const orderModels = {
  digikala: DgkOrderModel,
  snapp: SnpOrderModel,
  basalaam: BslOrderModel,
} as const;

export async function POST(req: NextRequest) {
  try {
    const user = await requirePermission(req, 'products:write');
    const input = inputSchema.parse(await req.json());
    await connectMongoose();
    const movement = await MarketplaceInventoryMovementModel.findById(input.movementId).lean();
    if (!movement) return jsonError(404, 'حرکت موجودی پیدا نشد.');
    const model = orderModels[movement.channel];
    const compensation = buildMarketplaceInventoryCompensation({
      operation: movement.operation,
      operationKey: movement.operationKey,
      adjustments: movement.adjustments ?? [],
    });
    const result = await applyMarketplaceInventoryMovement({
      channel: movement.channel,
      vendorId: movement.vendorId,
      externalOrderId: movement.externalOrderId,
      externalOrderItemId: movement.externalOrderItemId,
      inventoryLineKey: movement.inventoryLineKey,
      operation: compensation.operation,
      operationVersion: compensation.operationVersion,
      orderModel: model,
      orderDocumentId: movement.orderDocumentId,
      orderMatch: {
        inventoryState: { $in: ['pending', 'processing', 'applied', 'failed', 'reverted'] },
      },
      orderSet: { inventoryRevertedFromMovement: movement._id.toString() },
      orderUnset: [
        'inventoryError',
        'inventoryErrorAt',
        'inventoryProcessingAt',
        'inventoryProcessingOp',
      ],
      targetInventoryState: movement.operation === 'deduct' ? 'reverted' : 'applied',
      variantIds: (movement.adjustments ?? []).map((row) => row.variantId),
      quantityDelta: compensation.quantityDelta,
      metadata: { reason: 'admin:marketplace-inventory-revert', revertOf: movement._id.toString() },
    });
    logAuditLater({
      action: 'update',
      entity: 'marketplace-inventory',
      entityId: result.movementId,
      summary: `برگشت حرکت موجودی ${movement.channel}`,
      actor: actorFromUser(user),
      metadata: {
        revertOf: movement._id.toString(),
        sourceOperationKey: movement.operationKey,
        result,
      },
      ...requestContext(req),
    });
    return NextResponse.json({ ok: true, data: result });
  } catch (error) {
    if (error instanceof z.ZodError) return jsonError(422, 'شناسه حرکت موجودی معتبر نیست.');
    if (error instanceof HttpError) return jsonError(error.status, error.message);
    return jsonError(400, error instanceof Error ? error.message : 'برگشت حرکت موجودی ناموفق بود.');
  }
}
