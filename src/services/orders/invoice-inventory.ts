import { Types, type ClientSession } from 'mongoose';
import ProductModel, { type VariantSchema } from '@/models/catalog/Product';
import { type InvoiceDocument } from '@/models/orders/Invoice';
import { WMS_ENABLED } from '@/lib/feature-flags';
import { syncLinkedVariantToServices } from '@/services/sync/service-stock';
import { logErrorLater } from '@/observability/error-log';
import { convertQuantitySafely } from '@/services/orders/invoice-helpers';
import {
  computeSellableQuantity,
  getInventoryBaseQuantity,
  getInventoryReservations,
  hasSupportedInventoryPrecision,
  hasValidInventoryPrecisionForTrackingUnit,
  INVENTORY_DECIMAL_PLACES,
  roundInventoryQuantity,
} from '@/lib/inventory-state';
import { adjustVariantBaseQuantity } from '@/services/inventory/variant-inventory-state';
import { consumeWmsStockForOrder, returnWmsStockForOrder } from '@/services/wms/orderStockBridge';
import {
  holdInvoiceLineInWarehouse,
  releaseInvoiceLineInWarehouse,
} from '@/services/orders/invoice-fulfilment';

export type InventoryAdjustmentFailureReason =
  | 'product_not_found'
  | 'variant_not_found'
  | 'invalid_inventory_configuration'
  | 'insufficient_inventory'
  | 'inventory_frozen';

export class InventoryAdjustmentError extends Error {
  constructor(
    public readonly reason: InventoryAdjustmentFailureReason,
    message?: string,
  ) {
    super(message ?? reason);
    this.name = 'InventoryAdjustmentError';
  }
}

function invalidInventoryQuantity(message: string): never {
  throw new InventoryAdjustmentError('invalid_inventory_configuration', message);
}

function validateInventoryDelta(quantity: number, trackingUnit: string): number {
  if (quantity <= 0 || !hasValidInventoryPrecisionForTrackingUnit(quantity, trackingUnit)) {
    invalidInventoryQuantity(
      `Invalid inventory quantity; ${trackingUnit} supports at most ${INVENTORY_DECIMAL_PLACES} decimal places and countable units must be whole`,
    );
  }
  return roundInventoryQuantity(quantity);
}

export function computeInventoryDelta(
  line: InvoiceDocument['lines'][number],
  variant: VariantSchema,
): number {
  const trackingUnit = variant.inventory?.trackingUnit;
  if (!trackingUnit) {
    throw new InventoryAdjustmentError(
      'invalid_inventory_configuration',
      'Variant inventory tracking unit missing',
    );
  }

  if (line.priceModel === 'fixed') {
    const qty = line.qty ?? 0;
    if (!Number.isFinite(qty) || qty <= 0 || !Number.isInteger(qty)) {
      invalidInventoryQuantity('Invalid inventory quantity for fixed-price invoice line');
    }
    return validateInventoryDelta(qty, trackingUnit);
  }

  const requestedQty = line.requestedQty ?? 0;
  if (
    !Number.isFinite(requestedQty) ||
    requestedQty <= 0 ||
    !hasSupportedInventoryPrecision(requestedQty)
  ) {
    invalidInventoryQuantity(
      `Invalid requested inventory quantity; at most ${INVENTORY_DECIMAL_PLACES} decimal places are supported`,
    );
  }

  const requestedUnit = line.requestedUnit ?? line.unitOfMeasure ?? trackingUnit;
  const priceUnit = line.unitOfMeasure ?? trackingUnit;

  let quantity: number;
  try {
    quantity = convertQuantitySafely(requestedQty, requestedUnit, priceUnit);
    quantity = convertQuantitySafely(quantity, priceUnit, trackingUnit);
  } catch {
    invalidInventoryQuantity('Invalid inventory unit conversion for invoice line');
  }

  return validateInventoryDelta(quantity, trackingUnit);
}

type InventoryAdjustmentPlan = {
  productId: Types.ObjectId;
  variantId: Types.ObjectId;
  delta: number;
  barcode?: string;
};

export type InvoiceInventoryPreflightItem = {
  productId: string;
  variantId: string;
  barcode?: string;
  requestedQuantity: number;
  availableQuantity: number;
  ok: boolean;
  reason?: InventoryAdjustmentFailureReason;
};

export type InvoiceInventoryPreflightResult = {
  ok: boolean;
  items: InvoiceInventoryPreflightItem[];
};

function asObjectId(value: unknown): Types.ObjectId {
  if (value instanceof Types.ObjectId) return value;
  return new Types.ObjectId(String(value));
}

async function buildAdjustmentPlan(
  lines: InvoiceDocument['lines'],
  session?: ClientSession,
): Promise<InventoryAdjustmentPlan[]> {
  const productIds = Array.from(new Set(lines.map((line) => String(line.productId))));

  const products = await ProductModel.find({
    _id: { $in: productIds.map((id) => new Types.ObjectId(id)) },
  })
    .session(session ?? null)
    .exec();

  const productMap = new Map(products.map((product) => [product._id.toString(), product]));
  const planByVariant = new Map<string, InventoryAdjustmentPlan>();

  for (const line of lines) {
    const productId = asObjectId(line.productId);
    const variantId = asObjectId(line.variantId);
    const product = productMap.get(productId.toString());
    if (!product) {
      throw new InventoryAdjustmentError(
        'product_not_found',
        `Product ${productId.toString()} not found for invoice adjustment`,
      );
    }

    const variant = product.variants?.find(
      (candidate) => String(candidate._id) === variantId.toString(),
    );
    if (!variant) {
      throw new InventoryAdjustmentError(
        'variant_not_found',
        `Variant ${variantId.toString()} not found for product ${productId.toString()}`,
      );
    }

    const delta = computeInventoryDelta(line, variant);
    if (delta <= 0) {
      throw new InventoryAdjustmentError(
        'invalid_inventory_configuration',
        'Computed inventory delta is not positive',
      );
    }

    const key = `${productId.toString()}:${variantId.toString()}`;
    const current = planByVariant.get(key);
    if (current) {
      current.delta = roundInventoryQuantity(current.delta + delta);
    } else {
      planByVariant.set(key, {
        productId,
        variantId,
        delta,
        barcode: variant.barcode,
      });
    }
  }

  return Array.from(planByVariant.values());
}

export async function checkInvoiceInventoryAvailability(
  lines: InvoiceDocument['lines'],
  session?: ClientSession,
): Promise<InvoiceInventoryPreflightResult> {
  const plan = await buildAdjustmentPlan(lines, session);
  const items: InvoiceInventoryPreflightItem[] = [];

  for (const item of plan) {
    const product = await ProductModel.findOne(
      { _id: item.productId, 'variants._id': item.variantId },
      { 'variants.$': 1 },
    )
      .session(session ?? null)
      .lean();
    const inventory = product?.variants?.[0]?.inventory;
    if (!inventory) {
      items.push({
        productId: item.productId.toString(),
        variantId: item.variantId.toString(),
        barcode: item.barcode,
        requestedQuantity: item.delta,
        availableQuantity: 0,
        ok: false,
        reason: 'variant_not_found',
      });
      continue;
    }
    const availableQuantity = computeSellableQuantity({
      baseQuantity: getInventoryBaseQuantity(inventory),
      reservations: getInventoryReservations(inventory),
    });
    items.push({
      productId: item.productId.toString(),
      variantId: item.variantId.toString(),
      barcode: item.barcode,
      requestedQuantity: item.delta,
      availableQuantity,
      ok: availableQuantity >= item.delta,
      reason: availableQuantity >= item.delta ? undefined : 'insufficient_inventory',
    });
  }

  return { ok: items.every((item) => item.ok), items };
}

/** Sellable quantity after a hold — the number every marketplace should see. */
async function readSellableQuantity(
  variantId: Types.ObjectId,
  session?: ClientSession,
): Promise<number> {
  const product = await ProductModel.findOne({ 'variants._id': variantId }, { 'variants.$': 1 })
    .session(session ?? null)
    .lean();
  const inventory = product?.variants?.[0]?.inventory;
  return computeSellableQuantity({
    baseQuantity: getInventoryBaseQuantity(inventory),
    reservations: getInventoryReservations(inventory),
  });
}

async function applyAtomicAdjustment(
  item: InventoryAdjustmentPlan,
  mode: 'deduct' | 'restore',
  session?: ClientSession,
  orderKey?: string,
): Promise<number | undefined> {
  const signedDelta = mode === 'deduct' ? -item.delta : item.delta;
  const product = await ProductModel.findOne(
    { _id: item.productId, 'variants._id': item.variantId },
    { 'variants.$': 1 },
  )
    .session(session ?? null)
    .lean();
  const inventoryBefore = product?.variants?.[0]?.inventory;
  if (!inventoryBefore) {
    throw new InventoryAdjustmentError('variant_not_found');
  }
  let quantity: number | undefined;
  try {
    quantity = await adjustVariantBaseQuantity(item.variantId, signedDelta, {
      session,
      // A storefront order may consume only the sellable remainder. Marketplace
      // sale handlers intentionally keep the legacy base check because they can
      // be fulfilling stock already held in their own reservation ledger.
      enforceSellable: mode === 'deduct',
      reason: `invoice:${mode}`,
    });
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.startsWith('insufficient_base_inventory:') ||
        error.message.startsWith('insufficient_sellable_inventory:'))
    ) {
      throw new InventoryAdjustmentError(
        'insufficient_inventory',
        `Unable to ${mode} inventory for variant ${item.variantId.toString()}`,
      );
    }
    if (
      error instanceof Error &&
      (error.message.startsWith('inventory_delta_below_precision:') ||
        error.message.startsWith('inventory_delta_precision_exceeded:'))
    ) {
      throw new InventoryAdjustmentError(
        'invalid_inventory_configuration',
        `Inventory quantity for variant ${item.variantId.toString()} exceeds supported precision`,
      );
    }
    throw error;
  }

  // Move the physical bin to match the sale. Without this every storefront
  // order pushed WMS out of parity with the catalog, which then blocked the
  // whole warehouse module for that variant.
  if (WMS_ENABLED && orderKey) {
    const bridge = mode === 'deduct' ? consumeWmsStockForOrder : returnWmsStockForOrder;
    try {
      await bridge({
        variantId: item.variantId,
        quantity: item.delta,
        channel: 'site',
        orderKey,
        note: `invoice ${orderKey}`,
        session,
      });
    } catch (error) {
      // With a caller-owned transaction both writes roll back together. On
      // standalone Mongo deployments the catalog adjustment above has already
      // committed while the WMS bridge runs in its own transaction. Undo that
      // single line here; the outer batch rollback cannot see it because this
      // function did not return successfully and therefore did not add it to
      // `applied` yet.
      if (!session) {
        try {
          await adjustVariantBaseQuantity(item.variantId, -signedDelta, {
            enforceSellable: false,
            reason: 'invoice:wms-bridge-rollback',
          });
        } catch (rollbackError) {
          logErrorLater({
            category: 'inventory',
            source: 'orders.invoice-inventory.wms-bridge-rollback',
            message: 'invoice_catalog_adjustment_rollback_failed',
            error: rollbackError,
            metadata: {
              orderKey,
              variantId: item.variantId.toString(),
              originalMode: mode,
              delta: item.delta,
            },
          });
        }
      }
      throw error;
    }
  }

  if (typeof quantity === 'number') return quantity;
  const inventory = product?.variants?.[0]?.inventory;
  return computeSellableQuantity({
    baseQuantity: getInventoryBaseQuantity(inventory),
    reservations: getInventoryReservations(inventory),
  });
}

export async function adjustInventoryForInvoice(
  invoice: InvoiceDocument,
  mode: 'deduct' | 'restore',
  session?: ClientSession,
) {
  const lines = invoice.lines ?? [];
  if (lines.length === 0) {
    return;
  }

  const plan = await buildAdjustmentPlan(lines, session);
  const stockSyncPayload: Array<{ variantId: string; barcode?: string; stock: number }> = [];
  const applied: InventoryAdjustmentPlan[] = [];
  const held: InventoryAdjustmentPlan[] = [];
  const orderKey = invoice.number || String(invoice._id);

  for (const item of plan) {
    try {
      // Prefer holding the units in their bin over deducting them outright.
      // Only a line the warehouse can fully account for takes this path; every
      // other line falls through to the catalog adjustment below.
      const heldInWarehouse =
        mode === 'deduct'
          ? await holdInvoiceLineInWarehouse(invoice, item, session)
          : await releaseInvoiceLineInWarehouse(invoice, item, session);
      if (heldInWarehouse) {
        if (mode === 'deduct') held.push(item);
        stockSyncPayload.push({
          variantId: item.variantId.toString(),
          barcode: item.barcode,
          stock: await readSellableQuantity(item.variantId, session),
        });
        continue;
      }

      const nextQuantity = await applyAtomicAdjustment(item, mode, session, orderKey);
      applied.push(item);
      if (typeof nextQuantity === 'number') {
        stockSyncPayload.push({
          variantId: item.variantId.toString(),
          barcode: item.barcode,
          stock: nextQuantity,
        });
      }
    } catch (error) {
      if (mode === 'restore' && error instanceof InventoryAdjustmentError) {
        console.warn(
          `Skipping inventory restore for invoice ${invoice.number ?? invoice._id.toString()} line ${item.variantId.toString()}`,
          error.reason,
        );
        continue;
      }
      // Without a transaction the earlier lines have already committed, so undo
      // them by hand. Holds have to be undone too — a bin reservation left
      // behind by a failed order keeps its units off sale forever.
      if (!session && (applied.length > 0 || held.length > 0)) {
        await Promise.allSettled([
          ...applied.map((appliedItem) =>
            applyAtomicAdjustment(
              appliedItem,
              mode === 'deduct' ? 'restore' : 'deduct',
              undefined,
              orderKey,
            ),
          ),
          ...held.map((heldItem) => releaseInvoiceLineInWarehouse(invoice, heldItem)),
        ]);
      }
      throw error;
    }
  }

  // Fire-and-forget push, but record per-item failures: the summary resolves
  // even when every marketplace call inside it failed, so without inspecting it
  // the drift stayed invisible until the reconcile sweep (if enabled).
  void Promise.allSettled(
    stockSyncPayload.map(async (item) => {
      const summary = await syncLinkedVariantToServices(item.variantId, item.barcode, {
        stock: item.stock,
      });
      if (summary.failed > 0) {
        logErrorLater({
          category: 'sync',
          source: 'orders.invoice-inventory.push',
          message: 'invoice_stock_push_failed',
          metadata: {
            invoice: invoice.number ?? String(invoice._id),
            variantId: item.variantId,
            barcode: item.barcode,
            stock: item.stock,
            errors: summary.errors,
          },
        });
      }
    }),
  ).then((results) => {
    for (const result of results) {
      if (result.status === 'rejected') {
        logErrorLater({
          category: 'sync',
          source: 'orders.invoice-inventory.push',
          error: result.reason,
          metadata: { invoice: invoice.number ?? String(invoice._id) },
        });
      }
    }
  });
}

function isSkippableInventoryError(error: InventoryAdjustmentError): boolean {
  return error.reason === 'product_not_found' || error.reason === 'variant_not_found';
}

export async function adjustInventorySafely(
  invoice: InvoiceDocument,
  mode: 'deduct' | 'restore',
  session: ClientSession | undefined,
  context: string,
) {
  try {
    await adjustInventoryForInvoice(invoice, mode, session);
  } catch (error) {
    if (
      mode === 'restore' &&
      error instanceof InventoryAdjustmentError &&
      isSkippableInventoryError(error)
    ) {
      console.warn(
        `Inventory restore skipped for invoice ${invoice.number ?? invoice._id.toString()} (${context}): ${error.reason}`,
      );
      return;
    }
    throw error;
  }
}
