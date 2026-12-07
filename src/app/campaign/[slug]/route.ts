import { NextRequest, NextResponse } from 'next/server';
import { connectMongoose } from '@/lib/mongoose';
import CampaignLinkModel from '@/business/model-access/crm/CampaignLink';
import { currentSiteKey } from '@/services/settings/siteScope';

export async function GET(req: NextRequest, context: { params: Promise<{ slug: string }> }) {
  const { slug } = await context.params;
  await connectMongoose();
  const row = await CampaignLinkModel.findOne({
    siteKey: currentSiteKey(),
    slug: slug.trim(),
    active: true,
  }).lean();
  if (!row || (row.expiresAt && new Date(row.expiresAt).getTime() <= Date.now())) {
    return new NextResponse('این لینک کمپین دیگر فعال نیست.', {
      status: 410,
      headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' },
    });
  }
  await CampaignLinkModel.updateOne({ _id: row._id }, { $inc: { clicks: 1 } });
  const target = new URL('/cart', req.url);
  target.searchParams.set('buy', row.variants.map((variant) => variant.variantId).join(','));
  target.searchParams.set('qty', row.variants.map((variant) => String(variant.quantity)).join(','));
  if (row.coupon) target.searchParams.set('coupon', row.coupon);
  target.searchParams.set('gateway', row.gateway);
  target.searchParams.set('utm_campaign', row.slug);
  target.searchParams.set('utm_source', row.source);
  target.searchParams.set('utm_medium', row.medium);
  return NextResponse.redirect(target, { status: 307 });
}
