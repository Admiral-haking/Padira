import { NextRequest, NextResponse } from 'next/server';

import { HttpError, requirePermission } from '@/lib/auth';
import { jsonError } from '@/lib/http';
import { logErrorLater } from '@/observability/error-log';
import {
  searchLabelVariants,
  type LabelSearchFilters,
} from '@/services/labels/labelCatalogService';

export const runtime = 'nodejs';

const STATUSES = new Set(['all', 'active', 'inactive']);
const STOCK_FILTERS = new Set(['all', 'in_stock', 'out_of_stock']);

function intParam(value: string | null, fallback: number) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : fallback;
}

function enumParam<T extends string>(value: string | null, allowed: Set<string>, fallback: T): T {
  return allowed.has(value ?? '') ? (value as T) : fallback;
}

export async function GET(req: NextRequest) {
  try {
    await requirePermission(req, 'products:read');
    const params = req.nextUrl.searchParams;
    const filters: LabelSearchFilters = {
      q: params.get('q') ?? undefined,
      page: intParam(params.get('page'), 1),
      limit: intParam(params.get('limit'), 30),
      status: enumParam(params.get('status'), STATUSES, 'all'),
      stock: enumParam(params.get('stock'), STOCK_FILTERS, 'all'),
      hasBarcode: params.get('hasBarcode') === '1',
    };

    return NextResponse.json(await searchLabelVariants(filters));
  } catch (error) {
    if (error instanceof HttpError) return jsonError(error.status, error.message);
    logErrorLater({
      category: 'api',
      source: 'admin.labels.search',
      error,
      statusCode: 500,
      route: req.nextUrl.pathname,
      method: req.method,
    });
    return jsonError(500, 'دریافت فهرست کالاها برای چاپ لیبل ناموفق بود.');
  }
}
