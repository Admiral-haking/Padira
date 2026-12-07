import { NextRequest, NextResponse } from 'next/server';

import { requirePermission } from '@/lib/auth';
import {
  getDigikalaTransferOperation,
  prioritizeDigikalaTransferOperation,
  retryDigikalaTransferOperation,
} from '@/services/digikala/transfer-operation';
import { resolveDigikalaTransferSiteBaseUrl } from '@/services/digikala/transfer-job-payload';
import { axiosRequest } from '@/utils/axios-request';
import type { DigikalaTransferPreflight } from '@/services/digikala/transfer-operation-contract';

export const runtime = 'nodejs';

type RouteContext = { params: Promise<{ id: string }> };

function normalizedPreflight(value: Record<string, any>): DigikalaTransferPreflight {
  const rules = value.creationRules ?? {};
  const warning =
    value.creationRulesWarning ||
    (value.canSell !== true ? 'مجوز فروش مقصد به‌صورت قطعی تأیید نشد.' : '') ||
    (!value.creationRules || !rules.variantTheme ? 'قوانین ساخت واریانت مقصد کامل نیست.' : '');
  return {
    checkedAt: new Date().toISOString(),
    canSell: value.canSell === true,
    variantTheme: String(rules.variantTheme ?? 'no_color_no_size'),
    ...(value.creationRulesDeferred === true ? { rulesDeferredUntilAssignment: true } : {}),
    sizeGuide: {
      required: rules.sizeGuide?.required === true,
      fields: Array.isArray(rules.sizeGuide?.fields) ? rules.sizeGuide.fields : [],
    },
    ...(warning ? { warning: String(warning).slice(0, 500) } : {}),
  };
}

export async function GET(_req: NextRequest, context: RouteContext) {
  await requirePermission(_req, 'products:write');
  const { id } = await context.params;
  const operation = await getDigikalaTransferOperation(id);
  return operation
    ? NextResponse.json({ ok: true, operation })
    : NextResponse.json({ error: 'عملیات انتقال پیدا نشد' }, { status: 404 });
}

export async function POST(req: NextRequest, context: RouteContext) {
  const actor = await requirePermission(req, 'products:write');
  const { id } = await context.params;
  const body = await req.json().catch(() => ({}));
  if (!['prioritize', 'retry'].includes(body?.action))
    return NextResponse.json({ error: 'عملیات پشتیبانی نمی‌شود' }, { status: 400 });
  try {
    if (body.action === 'retry') {
      const siteBaseUrl = resolveDigikalaTransferSiteBaseUrl(
        req.nextUrl.origin,
        process.env.APP_BASE_URL || process.env.NEXT_PUBLIC_SITE_URL || '',
      );
      if (!siteBaseUrl)
        return NextResponse.json({ error: 'آدرس callback سایت تنظیم نشده است.' }, { status: 503 });
      const previous = await getDigikalaTransferOperation(id);
      if (!previous) return NextResponse.json({ error: 'عملیات انتقال پیدا نشد' }, { status: 404 });
      const previewResponse = await axiosRequest(`${siteBaseUrl}/api/digikala/become-seller`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Sync-Worker-Key': String(process.env.SYNC_WORKER_CONTROL_API_KEY ?? ''),
        },
        body: JSON.stringify({
          targetVendorId: previous.targetVendorId,
          product_id: previous.productId,
          step: 'preview',
        }),
        timeoutMs: 60_000,
      });
      const previewBody = (await previewResponse.json().catch(() => ({}))) as Record<string, any>;
      if (!previewResponse.ok)
        return NextResponse.json(
          { error: String(previewBody.error ?? 'قوانین مقصد خوانده نشد.') },
          { status: previewResponse.status },
        );
      const operation = await retryDigikalaTransferOperation({
        id,
        siteBaseUrl,
        variantKeys: Array.isArray(body.variantKeys) ? body.variantKeys.map(String) : undefined,
        preflight: normalizedPreflight(previewBody),
        requestedBy: String(actor._id),
      });
      return NextResponse.json({ ok: true, operation }, { status: 202 });
    }
    const result = await prioritizeDigikalaTransferOperation(id);
    return NextResponse.json({
      ok: result.accepted.length > 0,
      ...result,
      message: result.accepted.length
        ? 'عملیات در صف انتقال اولویت گرفت.'
        : 'فقط jobهای منتظر قابل اولویت‌بندی هستند.',
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'اولویت‌بندی ناموفق بود' },
      { status: 404 },
    );
  }
}
