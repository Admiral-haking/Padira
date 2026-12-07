import { NextRequest, NextResponse } from 'next/server';
import { HttpError, requirePermission } from '@/lib/auth';
import { jsonError } from '@/lib/http';
import { applySuggestion } from '@/services/seo/seoEngine';

export const runtime = 'nodejs';

/** Approve a suggestion (body rewrite or FAQ) and apply it. */
export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    await requirePermission(req, 'catalog:publish');
    const { id } = await ctx.params;
    const result = await applySuggestion(id);
    if (!result.ok) {
      return jsonError(result.error === 'not_found' ? 404 : 409, result.error ?? 'apply failed');
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof HttpError) return jsonError(error.status, error.message);
    return jsonError(500, error instanceof Error ? error.message : 'خطا در اعمال پیشنهاد.');
  }
}
