import { NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/lib/auth';
import { executeSiteRequest } from '@/services/sync/site-request-executor';
import { patchVariant } from '@/services/catalog/variantsService';
import { PADIRA_EXTERNAL_CATALOG_SYNC_DISABLED, padiraCatalogSyncMessage } from '@/config/padira';

export const runtime = 'nodejs';

async function executeBulkEdit(ids: string[], updates: Record<string, unknown>, sync: boolean) {
  const results: Array<{ id: string; ok: boolean; error?: string }> = [];
  for (const id of ids) {
    try {
      await patchVariant({ variantId: id, updates }, sync);
      results.push({ id, ok: true });
    } catch (error) {
      results.push({
        id,
        ok: false,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }
  const failed = results.filter((item) => !item.ok);
  return { total: results.length, succeeded: results.length - failed.length, failed, results };
}

export async function POST(req: NextRequest) {
  await requirePermission(req, 'products:write');
  const body = await req.json();
  const ids = Array.isArray(body?.ids)
    ? Array.from(
        new Set(
          (body.ids as unknown[])
            .map((id: unknown) => String(id).trim())
            .filter((id: string) => Boolean(id)),
        ),
      )
    : [];
  if (!ids.length || !body?.updates || typeof body.updates !== 'object') {
    return NextResponse.json({ error: 'شناسه و تغییرات واریانت الزامی است' }, { status: 400 });
  }
  if (PADIRA_EXTERNAL_CATALOG_SYNC_DISABLED && body.sync === true) {
    return NextResponse.json({ error: padiraCatalogSyncMessage() }, { status: 409 });
  }
  if (ids.length > 10_000) {
    return NextResponse.json(
      { error: 'حداکثر ۱۰٬۰۰۰ واریانت در هر عملیات مجاز است' },
      { status: 400 },
    );
  }
  const runAfter = body.runAfter ? new Date(String(body.runAfter)) : undefined;
  if (runAfter && Number.isNaN(runAfter.getTime())) {
    return NextResponse.json({ error: 'زمان اجرای عملیات معتبر نیست' }, { status: 400 });
  }
  const requestKey = `site:bulk-variant-edit:${ids.slice().sort().join(',')}:${JSON.stringify(body.updates)}:${runAfter?.toISOString() ?? 'now'}`;
  const execution = await executeSiteRequest({
    requestKey,
    kind: 'bulk-variant-edit',
    payload: { ids, updates: body.updates, sync: false },
    run: () => executeBulkEdit(ids, body.updates as Record<string, unknown>, false),
  });
  const result = execution.result ?? { total: ids.length, succeeded: 0, failed: [], results: [] };
  return NextResponse.json(
    {
      ok: true,
      queued: false,
      executor: 'site-request',
      existing: execution.existing,
      job: {
        _id: execution.requestId,
        status: result.failed?.length ? 'failed' : 'succeeded',
        payload: { ids, updates: body.updates, sync: false },
        result,
      },
    },
    { status: 202 },
  );
}
