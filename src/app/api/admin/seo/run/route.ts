import { NextRequest, NextResponse } from 'next/server';
import { HttpError, requirePermission } from '@/lib/auth';
import { jsonError } from '@/lib/http';
import { runSeoBatch } from '@/services/seo/seoEngine';

export const runtime = 'nodejs';
export const maxDuration = 300;

/** Manual "optimise now" trigger from the admin dashboard. */
export async function POST(req: NextRequest) {
  try {
    await requirePermission(req, 'catalog:publish');
    const body = await req.json().catch(() => ({}));
    const batchSize = Number(body?.batchSize) || undefined;
    const summary = await runSeoBatch({ batchSize, source: 'manual' });
    return NextResponse.json({ data: summary });
  } catch (error) {
    if (error instanceof HttpError) return jsonError(error.status, error.message);
    return jsonError(500, error instanceof Error ? error.message : 'خطا در اجرای موتور سئو.');
  }
}
