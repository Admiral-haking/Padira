import { NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/lib/auth';
import { createProductCreationDraft } from '@/services/marketplace/product-creation/draft-service';
import { currentSiteKey } from '@/services/settings/siteScope';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  const actor = await requirePermission(req, 'products:write');
  const body = await req.json().catch(() => null);
  const payload = body?.payload && typeof body.payload === 'object' ? body.payload : body;
  if (!payload || typeof payload !== 'object' || Array.isArray(payload))
    return NextResponse.json({ error: 'payload معتبر الزامی است' }, { status: 400 });
  const result = await createProductCreationDraft({
    payload,
    source: body?.source,
    categoryTheme: body?.categoryTheme,
    createdBy: String((actor as any)?._id ?? (actor as any)?.id ?? '') || undefined,
    siteKey: currentSiteKey(),
  });
  return NextResponse.json({ ok: true, ...result }, { status: 201 });
}
