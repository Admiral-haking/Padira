import { NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/lib/auth';
import { connectMongoose } from '@/lib/mongoose';
import ProductModel from '@/business/model-access/catalog/Product';
import {
  findBulkOperation,
  markBulkOperationRolledBack,
  restoreBulkMarketplaceSnapshots,
} from '@/services/catalog/bulk-variant-operation';
import { TAGS, revalidatePath, revalidateTag } from '@/lib/cache';
import { PADIRA_EXTERNAL_CATALOG_SYNC_DISABLED, padiraCatalogSyncMessage } from '@/config/padira';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  await requirePermission(req, 'products:write');
  if (PADIRA_EXTERNAL_CATALOG_SYNC_DISABLED) {
    return NextResponse.json({ error: padiraCatalogSyncMessage() }, { status: 409 });
  }
  await connectMongoose();
  const { operationId } = await req.json();
  if (typeof operationId !== 'string' || !operationId.trim())
    return NextResponse.json({ error: 'شناسه عملیات الزامی است' }, { status: 400 });
  const operation = await findBulkOperation(operationId.trim());
  if (!operation) return NextResponse.json({ error: 'عملیات پیدا نشد' }, { status: 404 });
  if (operation.rolledBackAt)
    return NextResponse.json({ error: 'این عملیات قبلاً rollback شده است' }, { status: 409 });
  let restored = 0;
  const marketplaceResults: unknown[] = [];
  const failures: Array<{ variantId: string; error: string }> = [];
  for (const snapshot of operation.snapshots ?? []) {
    try {
      const result = await ProductModel.updateOne(
        { 'variants._id': snapshot.variantId },
        { $set: { 'variants.$': snapshot.variant } },
        { runValidators: true },
      );
      if (result.modifiedCount) restored += 1;
      else if (!result.matchedCount) throw new Error('واریانت برای rollback پیدا نشد');
      if (Array.isArray(snapshot.marketplaceSnapshots) && snapshot.marketplaceSnapshots.length) {
        marketplaceResults.push(
          ...(await restoreBulkMarketplaceSnapshots(snapshot.marketplaceSnapshots)),
        );
      }
    } catch (error) {
      failures.push({
        variantId: String(snapshot.variantId),
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }
  const marketplaceFailures = marketplaceResults.filter((item: any) => !item.ok);
  const ok = failures.length === 0 && marketplaceFailures.length === 0;
  if (ok) {
    await markBulkOperationRolledBack(operation.operationId);
    revalidateTag(TAGS.PRODUCT_LIST);
    revalidateTag(TAGS.CATALOG);
    revalidateTag(TAGS.OFFERS);
    revalidatePath('/');
  }
  return NextResponse.json(
    {
      ok,
      operationId: operation.operationId,
      restored,
      total: operation.snapshots?.length ?? 0,
      failures,
      marketplaceResults,
    },
    { status: ok ? 200 : 207 },
  );
}
