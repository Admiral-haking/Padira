import { NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/lib/auth';
import {
  executeSiteRequest,
  getSiteRequestDisplayStatus,
} from '@/services/sync/site-request-executor';
import { axiosRequest } from '@/utils/axios-request';
import { createHash } from 'node:crypto';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  await requirePermission(req, 'products:write');
  const body = await req.json().catch(() => null);
  const vendorId = String(body?.vendorId ?? '').trim();
  const variants = Array.isArray(body?.variants) ? body.variants : [];
  if (!vendorId || !variants.length)
    return NextResponse.json({ error: 'vendorId و حداقل یک تنوع لازم است' }, { status: 400 });
  const sourceProductId = String(body?.sourceProductId ?? '').trim();
  const fingerprint = createHash('sha256')
    .update(
      JSON.stringify({
        sourceProductId,
        categoryId: body?.categoryId,
        variants: variants.map((item: any) => ({
          supplier_code: item?.supplier_code,
          price: item?.price,
          stock: item?.stock,
          color_id: item?.color_id,
          size_id: item?.size_id,
          theme_values: item?.theme_values,
          is_active: item?.is_active,
        })),
      }),
    )
    .digest('hex')
    .slice(0, 24);
  const requestKey = `site:marketplace-product-create:${vendorId}:${sourceProductId || 'no-source'}:${fingerprint}`;
  const execution = await executeSiteRequest({
    requestKey,
    kind: 'marketplace-product-create',
    payload: body,
    run: async () => {
      const response = await axiosRequest(`${req.nextUrl.origin}/api/digikala/product-creation`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Sync-Worker-Key': String(process.env.SYNC_WORKER_CONTROL_API_KEY ?? ''),
        },
        body: JSON.stringify({ ...body, step: 'submit' }),
        timeoutMs: 240_000,
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok)
        throw new Error(
          `marketplace_product_create_http_${response.status}:${JSON.stringify(result)}`,
        );
      return result;
    },
  });
  const result = execution.result ?? {};
  const resultForStatus = execution.result;
  return NextResponse.json(
    {
      ok: true,
      queued: !resultForStatus,
      executor: 'site-request',
      existing: execution.existing,
      job: {
        _id: execution.requestId,
        status: getSiteRequestDisplayStatus('marketplace-product-create', resultForStatus),
        payload: body,
        result,
      },
    },
    { status: 202 },
  );
}
