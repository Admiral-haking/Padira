import { patchVariant } from '@/services/catalog/variantsService';
import ProductModel from '@/business/model-access/catalog/Product';
import { requirePermission } from '@/lib/auth';
import { jsonError } from '@/lib/http';
import { connectMongoose } from '@/lib/mongoose';
import { actorFromUser } from '@/observability/audit-log';
import { PADIRA_EXTERNAL_CATALOG_SYNC_DISABLED, padiraCatalogSyncMessage } from '@/config/padira';
import {
  logVariantChangeFailure,
  logVariantMutations,
} from '@/services/observability/variant-change-log';
import { NextRequest, NextResponse } from 'next/server';

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(req: NextRequest, context: RouteContext): Promise<NextResponse> {
  const actor = await requirePermission(req, 'products:write');

  const params = await context.params;
  const searchParams = req.nextUrl.searchParams;
  // `!!searchParams.get('sync')` treated the STRING "false" as true, so an
  // explicit ?sync=false opted into exactly what it asked to opt out of.
  const syncParam = searchParams.get('sync');
  const requestedSync =
    syncParam !== null && syncParam !== 'false' && syncParam !== '0' && syncParam !== 'no';
  if (PADIRA_EXTERNAL_CATALOG_SYNC_DISABLED && requestedSync) {
    return jsonError(409, padiraCatalogSyncMessage());
  }
  const sync = false;
  await connectMongoose();
  let payload: any;
  try {
    payload = await req.json();
  } catch {
    return jsonError(400, 'Invalid JSON body');
  }
  try {
    const beforeProduct = await ProductModel.findOne({ 'variants._id': params.id })
      .select({ title: 1, slug: 1, variants: 1 })
      .lean();
    const res = await patchVariant(
      {
        variantId: params.id,
        updates: payload,
      },
      sync,
    );
    logVariantMutations({
      req,
      actor: actorFromUser(actor),
      beforeProduct,
      afterProduct: res.product,
      source: 'catalog.variant.patch',
      metadata: {
        sync: Boolean(sync),
        requestedUpdates: payload,
      },
    });
    return NextResponse.json(res);
  } catch (err) {
    logVariantChangeFailure({
      req,
      actorId: actor?._id ? String(actor._id) : undefined,
      source: 'catalog.variant.patch.failed',
      error: err,
      metadata: { variantId: params.id, sync: Boolean(sync) },
    });
    const message = err instanceof Error ? err.message : 'Failed to update variant';
    return jsonError(400, message);
  }
}
