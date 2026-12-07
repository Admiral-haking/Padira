import { NextRequest, NextResponse } from 'next/server';

import { HttpError, requirePermission } from '@/lib/auth';
import { jsonError } from '@/lib/http';
import { logErrorLater } from '@/observability/error-log';
import {
  getLabelSenderInfo,
  searchOrderLabels,
  type OrderLabelSearchFilters,
} from '@/services/labels/orderLabelService';

export const runtime = 'nodejs';

const STATUSES = new Set(['all', 'paid', 'pending']);

function intParam(value: string | null, fallback: number) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : fallback;
}

export async function GET(req: NextRequest) {
  try {
    await requirePermission(req, 'orders:read');
    const params = req.nextUrl.searchParams;
    const status = params.get('status') ?? 'all';
    const filters: OrderLabelSearchFilters = {
      q: params.get('q') ?? undefined,
      status: (STATUSES.has(status) ? status : 'all') as OrderLabelSearchFilters['status'],
      pendingShipmentOnly: params.get('pendingOnly') === '1',
      page: intParam(params.get('page'), 1),
      limit: intParam(params.get('limit'), 25),
    };

    // The sender block ships with the list so the label preview is complete on
    // first paint instead of flashing an empty store name.
    const [result, sender] = await Promise.all([searchOrderLabels(filters), getLabelSenderInfo()]);

    return NextResponse.json({ ...result, sender });
  } catch (error) {
    if (error instanceof HttpError) return jsonError(error.status, error.message);
    logErrorLater({
      category: 'api',
      source: 'admin.labels.orders',
      error,
      statusCode: 500,
      route: req.nextUrl.pathname,
      method: req.method,
    });
    return jsonError(500, 'دریافت سفارش‌ها برای چاپ لیبل ناموفق بود.');
  }
}
