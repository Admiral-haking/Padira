import { NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/lib/auth';
import {
  getProductCreationDraft,
  submitProductCreationDraftById,
  validateProductCreationDraftById,
} from '@/services/marketplace/product-creation/draft-service';
import { currentSiteKey } from '@/services/settings/siteScope';

export const runtime = 'nodejs';

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const actor = await requirePermission(req, 'products:read');
  const { id } = await params;
  const draft = await getProductCreationDraft({
    id,
    actorId: String((actor as any)?._id ?? (actor as any)?.id ?? ''),
    siteKey: currentSiteKey(),
  });
  return draft
    ? NextResponse.json({ ok: true, draft })
    : NextResponse.json({ error: 'draft_not_found' }, { status: 404 });
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const actor = await requirePermission(req, 'products:write');
  const { id } = await params;
  const actorId = String((actor as any)?._id ?? (actor as any)?.id ?? '');
  const siteKey = currentSiteKey();
  const body = await req.json().catch(() => ({}));
  if (!['validate', 'preview', 'submit'].includes(String(body?.action)))
    return NextResponse.json({ error: 'action_invalid' }, { status: 400 });
  if (body?.action === 'submit') {
    const destinations = Array.isArray(body?.destinations) ? body.destinations : [];
    if (!destinations.length)
      return NextResponse.json({ error: 'حداقل یک مقصد برای ثبت لازم است' }, { status: 400 });
    const result = await submitProductCreationDraftById({
      id,
      actorId,
      siteKey,
      destinations,
      platform: body?.platform,
      categoryTheme: body?.categoryTheme,
    });
    if (!result) return NextResponse.json({ error: 'draft_not_found' }, { status: 404 });
    if (!result.accepted)
      return NextResponse.json({ ok: false, ...result.validation }, { status: 422 });
    return NextResponse.json({ ok: true, ...result }, { status: 202 });
  }
  const result = await validateProductCreationDraftById({
    id,
    actorId,
    siteKey,
    platform: body?.platform,
    categoryTheme: body?.categoryTheme,
    preview: body.action === 'preview',
  });
  return result
    ? NextResponse.json({ ok: true, ...result })
    : NextResponse.json({ error: 'draft_not_found' }, { status: 404 });
}
