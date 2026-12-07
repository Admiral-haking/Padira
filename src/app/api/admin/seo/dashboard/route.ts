import { NextRequest, NextResponse } from 'next/server';
import { HttpError, requirePermission } from '@/lib/auth';
import { jsonError } from '@/lib/http';
import { getSeoDashboard } from '@/services/seo/seoEngine';
import { getGscDashboard } from '@/services/seo/searchConsole';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  try {
    await requirePermission(req, 'catalog:publish');
    const [dashboard, gsc] = await Promise.all([
      getSeoDashboard(),
      getGscDashboard().catch(() => null),
    ]);
    return NextResponse.json({ data: { ...dashboard, gsc } });
  } catch (error) {
    if (error instanceof HttpError) return jsonError(error.status, error.message);
    return jsonError(500, error instanceof Error ? error.message : 'خطا در داشبورد سئو.');
  }
}
