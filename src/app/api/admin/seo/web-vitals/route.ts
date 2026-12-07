import { NextRequest, NextResponse } from 'next/server';
import { HttpError, requirePermission } from '@/lib/auth';
import { jsonError } from '@/lib/http';
import { loadWebVitalsByRoute } from '@/services/seo/webVitals';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  try {
    await requirePermission(req, 'catalog:publish');
    const limit = Math.min(Math.max(Number(req.nextUrl.searchParams.get('limit')) || 25, 5), 100);
    const rows = await loadWebVitalsByRoute({ limit });
    return NextResponse.json({ data: rows });
  } catch (error) {
    if (error instanceof HttpError) return jsonError(error.status, error.message);
    return jsonError(
      500,
      error instanceof Error ? error.message : 'خطا در دریافت داده‌های Core Web Vitals.',
    );
  }
}
