import { NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/lib/auth';
import { currentSiteKey } from '@/services/settings/siteScope';
import { approveProductContent } from '@/services/marketplace/product-creation/draft-service';

export const runtime = 'nodejs';

function actorIdOf(actor: unknown) {
  const value = actor as { _id?: unknown; id?: unknown } | null;
  return String(value?._id ?? value?.id ?? '').trim();
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const actor = await requirePermission(req, 'products:write');
  const { id } = await params;
  const body = await req.json().catch(() => null);
  const proposalDigest = String(body?.proposalDigest ?? '').trim();
  const expectedVersion = Number(body?.expectedVersion);
  const patch = body?.patch;

  if (!/^[a-f0-9]{64}$/i.test(proposalDigest)) {
    return NextResponse.json({ error: 'proposal_digest_invalid' }, { status: 422 });
  }
  if (!Number.isInteger(expectedVersion) || expectedVersion < 1) {
    return NextResponse.json({ error: 'draft_version_invalid' }, { status: 422 });
  }
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) {
    return NextResponse.json({ error: 'content_patch_invalid' }, { status: 422 });
  }

  const result = await approveProductContent({
    id,
    actorId: actorIdOf(actor),
    siteKey: currentSiteKey(),
    proposalDigest,
    expectedVersion,
    patch,
    proposal: body?.proposal,
  });
  if (result.status === 'not_found') {
    return NextResponse.json({ error: 'draft_not_found' }, { status: 404 });
  }
  if (result.status === 'conflict') {
    return NextResponse.json({ error: 'draft_version_conflict' }, { status: 409 });
  }
  if (result.status === 'invalid') {
    return NextResponse.json({ error: 'content_approval_invalid' }, { status: 422 });
  }
  return NextResponse.json({ ok: true, ...result });
}
