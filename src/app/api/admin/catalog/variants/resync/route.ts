import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { connectMongoose } from '@/lib/mongoose';
import { requirePermission } from '@/lib/auth';
import { jsonError } from '@/lib/http';
import ProductModel from '@/business/model-access/catalog/Product';
import {
  canRunMarketplaceInventorySync,
  syncLinkedVariantToServices,
} from '@/services/sync/service-stock';
import {
  enqueueStandaloneJob,
  standaloneSyncWorkerEnabled,
} from '@/services/sync/worker-control-client';
import {
  computeSellableQuantity,
  getInventoryBaseQuantity,
  getInventoryReservations,
  inventoryQuantitiesEqual,
} from '@/lib/inventory-state';
import { PADIRA_EXTERNAL_CATALOG_SYNC_DISABLED, padiraCatalogSyncMessage } from '@/config/padira';

export const runtime = 'nodejs';
const bodySchema = z.object({ ids: z.array(z.string().trim().min(1)).min(1).max(500) });

export async function POST(req: NextRequest) {
  try {
    await requirePermission(req, 'products:write');
    if (PADIRA_EXTERNAL_CATALOG_SYNC_DISABLED) {
      return jsonError(409, padiraCatalogSyncMessage());
    }
    const body = bodySchema.parse(await req.json());
    body.ids = Array.from(new Set(body.ids));
    // A manual retry must not reuse a terminal job for the same stock value.
    const requestId = randomUUID();
    await connectMongoose();
    const rows = await ProductModel.find(
      { 'variants._id': { $in: body.ids } },
      { variants: 1 },
    ).lean();
    const variants = rows.flatMap((product) =>
      product.variants
        .filter((variant) => body.ids.includes(String(variant._id)))
        .map((variant) => {
          const stock = computeSellableQuantity({
            baseQuantity: getInventoryBaseQuantity(variant.inventory),
            reservations: getInventoryReservations(variant.inventory),
          });
          return {
            id: String(variant._id),
            barcode: variant.barcode,
            cachedStock: Number(variant.inventory?.quantity ?? 0),
            inventorySnapshot: variant.inventory,
            stock,
          };
        }),
    );

    if (!(await canRunMarketplaceInventorySync())) {
      return NextResponse.json(
        {
          ok: false,
          code: 'INVENTORY_SYNC_DISABLED',
          error: 'همگام‌سازی موجودی در حال حاضر متوقف است.',
        },
        { status: 409 },
      );
    }

    // Targeted retries belong to the worker queue. Running every marketplace
    // adapter directly inside the request made a multi-select resync wait for
    // the slowest provider and multiplied rate-limit pressure. The worker
    // handler performs the same read-back-aware sync with vendor limits.
    if (standaloneSyncWorkerEnabled()) {
      const results = await Promise.all(
        body.ids.map(async (id) => {
          const variant = variants.find((item) => item.id === id);
          if (!variant)
            return { id, ok: false, status: 'error' as const, error: 'واریانت پیدا نشد' };
          try {
            // Queue only the identity. The worker reads current reservations at
            // execution time; this request's snapshot can already be outdated.
            const queued = await enqueueStandaloneJob(
              'stock-to-services',
              {
                variantId: id,
                force: true,
                source: 'manual-variant-resync',
                // This marker is intentionally required by the worker before
                // it includes Snapp. Automatic stock jobs remain observe-only.
                manualSnapp: true,
                expectedInventorySnapshot: variant.inventorySnapshot,
              },
              `manual:variant-resync:${id}:${requestId}`,
              undefined,
              10,
            );
            return {
              id,
              ok: true,
              status: queued.existing ? ('queued' as const) : ('accepted' as const),
              jobId: queued.data._id,
              stock: variant.stock,
            };
          } catch (error) {
            return {
              id,
              ok: false,
              status: 'error' as const,
              error: error instanceof Error ? error.message : 'ثبت job ناموفق بود',
            };
          }
        }),
      );
      return NextResponse.json(
        {
          results,
          accepted: results.filter((item) => item.ok).length,
          succeeded: 0,
          pending: results.filter((item) => item.ok).length,
          queued: true,
        },
        { status: results.some((item) => !item.ok) ? 207 : 202 },
      );
    }

    const results = await Promise.all(
      body.ids.map(async (id) => {
        const variant = variants.find((item) => item.id === id);
        if (!variant) return { id, ok: false, error: 'واریانت پیدا نشد' };
        try {
          if (!inventoryQuantitiesEqual(variant.cachedStock, variant.stock)) {
            const repaired = await ProductModel.updateOne(
              { variants: { $elemMatch: { _id: id, inventory: variant.inventorySnapshot } } },
              { $set: { 'variants.$.inventory.quantity': variant.stock } },
            ).exec();
            if (repaired.matchedCount === 0) {
              return {
                id,
                ok: false,
                error: 'موجودی یا رزرو هم‌زمان تغییر کرد؛ ارسال مجدد را دوباره اجرا کنید.',
              };
            }
          }
          const summary = await syncLinkedVariantToServices(
            id,
            variant.barcode,
            { stock: variant.stock },
            { allowSnapp: true },
          );
          return {
            id,
            ok:
              summary.attempted > 0 &&
              summary.failed === 0 &&
              summary.succeeded === summary.attempted,
            summary,
            error:
              summary.errors?.[0] ??
              (summary.attempted === 0
                ? 'هیچ اتصال قابل‌ارسالی برای این واریانت پیدا نشد.'
                : undefined),
          };
        } catch (error) {
          return { id, ok: false, error: error instanceof Error ? error.message : 'خطای سینک' };
        }
      }),
    );
    return NextResponse.json({ results, succeeded: results.filter((item) => item.ok).length });
  } catch (error) {
    if (error instanceof z.ZodError)
      return jsonError(400, error.issues[0]?.message ?? 'درخواست نامعتبر');
    return jsonError(500, error instanceof Error ? error.message : 'ارسال گروهی موجودی ناموفق بود');
  }
}
