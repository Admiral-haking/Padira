import { NextRequest, NextResponse } from 'next/server';

import { HttpError, requirePermission } from '@/lib/auth';
import { jsonError } from '@/lib/http';
import {
  listCampaigns,
  previewCampaign,
  sendCampaign,
  MAX_CAMPAIGN_RECIPIENTS,
} from '@/services/crm/sms-campaigns';
import { DEFAULT_RECENCY_DAYS } from '@/services/crm/walk-in-segments';
import { isSmsAudienceSegment, SMS_AUDIENCE_LABELS } from '@/services/crm/sms-audiences';
import SmsCampaignModel from '@/business/model-access/crm/SmsCampaign';
import { currentSiteKey } from '@/services/settings/siteScope';
import { connectMongoose } from '@/lib/mongoose';

export const runtime = 'nodejs';

function parseRecencyDays(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : DEFAULT_RECENCY_DAYS;
}

/**
 * GET — campaign history plus a size preview for the segment being composed.
 *
 * Preview and history share a route because the composer needs both on open, and
 * the preview is what stops an operator discovering the audience size only after
 * the money is spent.
 */
export async function GET(req: NextRequest): Promise<NextResponse> {
  try {
    // Same permission the walk-in list already requires: anyone who may read the
    // numbers may see what was sent to them.
    await requirePermission(req, 'orders:read');

    const params = req.nextUrl.searchParams;
    const segmentParam = params.get('segment');
    const recencyDays = parseRecencyDays(params.get('recencyDays'));

    const [campaigns, preview] = await Promise.all([
      listCampaigns(),
      isSmsAudienceSegment(segmentParam) ? previewCampaign(segmentParam, recencyDays) : null,
    ]);

    return NextResponse.json({
      data: {
        campaigns,
        preview,
        segments: SMS_AUDIENCE_LABELS,
        limit: MAX_CAMPAIGN_RECIPIENTS,
        defaultRecencyDays: DEFAULT_RECENCY_DAYS,
      },
    });
  } catch (error) {
    if (error instanceof HttpError) return jsonError(error.status, error.message);
    console.error('Failed to load SMS campaigns', error);
    return jsonError(500, 'بارگیری کمپین‌ها ناموفق بود.');
  }
}

/** POST — actually send. Requires write access: this spends the shop's credit. */
export async function POST(req: NextRequest): Promise<NextResponse> {
  try {
    const actor = await requirePermission(req, 'orders:write');

    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) return jsonError(400, 'درخواست نامعتبر است.');

    const segment = body.segment;
    if (!isSmsAudienceSegment(segment)) {
      return jsonError(400, 'دستهٔ مخاطبان نامعتبر است.');
    }

    const campaign = await sendCampaign({
      title: String(body.title ?? ''),
      message: String(body.message ?? ''),
      segment,
      recencyDays: parseRecencyDays(body.recencyDays),
      createdByUserId: actor?._id ? String(actor._id) : undefined,
      offerCode: typeof body.offerCode === 'string' ? body.offerCode : undefined,
      link: typeof body.link === 'string' ? body.link : undefined,
      scheduledAt:
        typeof body.scheduledAt === 'string' && !Number.isNaN(new Date(body.scheduledAt).getTime())
          ? new Date(body.scheduledAt)
          : undefined,
    });

    return NextResponse.json({ data: campaign });
  } catch (error) {
    if (error instanceof HttpError) return jsonError(error.status, error.message);
    const message = error instanceof Error ? error.message : 'ارسال کمپین ناموفق بود.';
    console.error('Failed to send SMS campaign', error);
    return jsonError(400, message);
  }
}

/** Cancels only a campaign that has not started spending SMS credit yet. */
export async function DELETE(req: NextRequest): Promise<NextResponse> {
  try {
    await requirePermission(req, 'orders:write');
    await connectMongoose();
    const id = req.nextUrl.searchParams.get('id')?.trim();
    if (!id) return jsonError(400, 'شناسهٔ کمپین الزامی است.');
    const result = await SmsCampaignModel.findOneAndUpdate(
      { _id: id, siteKey: currentSiteKey(), status: 'scheduled' },
      { $set: { status: 'cancelled', finishedAt: new Date() } },
      { new: true },
    ).lean();
    if (!result) return jsonError(409, 'این کمپین قابل لغو نیست.');
    return NextResponse.json({ data: result });
  } catch (error) {
    if (error instanceof HttpError) return jsonError(error.status, error.message);
    return jsonError(400, 'لغو کمپین ناموفق بود.');
  }
}
