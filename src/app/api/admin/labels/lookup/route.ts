import { NextRequest, NextResponse } from 'next/server';

import { HttpError, requirePermission } from '@/lib/auth';
import { jsonError } from '@/lib/http';
import { logErrorLater } from '@/observability/error-log';
import { lookupLabelVariant } from '@/services/labels/labelCatalogService';
import { normalizeBarcodeInput } from '@/utils/barcode-input';

export const runtime = 'nodejs';

/** Scanner station: resolve one scanned code to the variant behind it. */
export async function GET(req: NextRequest) {
  try {
    await requirePermission(req, 'products:read');
    const code = normalizeBarcodeInput(req.nextUrl.searchParams.get('code'));
    if (!code) return jsonError(400, 'کد اسکن‌شده خالی است.');

    const item = await lookupLabelVariant(code);
    if (!item) return NextResponse.json({ item: null, code }, { status: 404 });

    return NextResponse.json({ item, code });
  } catch (error) {
    if (error instanceof HttpError) return jsonError(error.status, error.message);
    logErrorLater({
      category: 'api',
      source: 'admin.labels.lookup',
      error,
      statusCode: 500,
      route: req.nextUrl.pathname,
      method: req.method,
    });
    return jsonError(500, 'جست‌وجوی کد اسکن‌شده ناموفق بود.');
  }
}
