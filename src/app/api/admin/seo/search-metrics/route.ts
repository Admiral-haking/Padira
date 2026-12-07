import { NextRequest, NextResponse } from 'next/server';
import { HttpError, requirePermission } from '@/lib/auth';
import { jsonError } from '@/lib/http';
import { getSearchConsoleInsights } from '@/services/seo/searchConsole';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  try {
    await requirePermission(req, 'catalog:publish');
    const limit = Math.min(Math.max(Number(req.nextUrl.searchParams.get('limit')) || 25, 5), 100);
    const data = await getSearchConsoleInsights(limit);
    return NextResponse.json({ data });
  } catch (error) {
    if (error instanceof HttpError) return jsonError(error.status, error.message);
    return jsonError(
      500,
      error instanceof Error ? error.message : 'خطا در دریافت داده‌های سرچ کنسول.',
    );
  }
}
