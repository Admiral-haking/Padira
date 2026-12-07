import { randomBytes } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { HttpError, requirePermission } from '@/lib/auth';
import { jsonError } from '@/lib/http';
import { connectMongoose } from '@/lib/mongoose';
import CampaignLinkModel from '@/business/model-access/crm/CampaignLink';
import { InvoiceModel } from '@/business/model-access/orders/Invoice';
import { CustomerVisitEventModel } from '@/business/model-access/observability/CustomerVisitEvent';
import { currentSiteKey } from '@/services/settings/siteScope';

const gateways = new Set(['zarinpal', 'snapppay', 'digipay', 'azkivam', 'torob']);
const clean = (value: unknown, max: number) =>
  String(value ?? '')
    .trim()
    .slice(0, max);
const slug = (value: unknown) =>
  clean(value, 100)
    .toLowerCase()
    .replace(/[^a-z0-9\u0600-\u06ff]+/gi, '-')
    .replace(/^-|-$/g, '');

function bodyVariants(value: unknown) {
  if (!Array.isArray(value)) return [];
  const map = new Map<string, number>();
  for (const item of value) {
    const record = item && typeof item === 'object' ? (item as Record<string, unknown>) : {};
    const id = clean(record.variantId, 80);
    const quantity = Math.max(1, Math.min(1000, Math.floor(Number(record.quantity) || 1)));
    if (id) map.set(id, Math.min(1000, (map.get(id) ?? 0) + quantity));
  }
  return [...map].map(([variantId, quantity]) => ({ variantId, quantity }));
}

function serialize(row: any, analytics?: Record<string, unknown>) {
  return {
    ...row,
    _id: String(row._id),
    createdAt: new Date(row.createdAt).toISOString(),
    updatedAt: new Date(row.updatedAt).toISOString(),
    expiresAt: row.expiresAt ? new Date(row.expiresAt).toISOString() : null,
    analytics: analytics ?? { visits: 0, sessions: 0, orders: 0, revenue: 0 },
  };
}

export async function GET(req: NextRequest) {
  try {
    await requirePermission(req, 'orders:read');
    await connectMongoose();
    const rows = await CampaignLinkModel.find({ siteKey: currentSiteKey() })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    const campaigns = rows.map((row) => row.slug).filter(Boolean);
    const [visits, orders] = campaigns.length
      ? await Promise.all([
          CustomerVisitEventModel.aggregate<{ _id: string; visits: number; sessions: string[] }>([
            { $match: { campaign: { $in: campaigns }, eventType: 'pageview' } },
            {
              $group: {
                _id: '$campaign',
                visits: { $sum: 1 },
                sessions: { $addToSet: '$sessionId' },
              },
            },
          ]),
          InvoiceModel.aggregate<{ _id: string; orders: number; revenue: number }>([
            {
              $match: {
                site: currentSiteKey(),
                status: 'paid',
                'attribution.campaign': { $in: campaigns },
              },
            },
            {
              $group: {
                _id: '$attribution.campaign',
                orders: { $sum: 1 },
                revenue: { $sum: '$grandTotal' },
              },
            },
          ]),
        ])
      : [[], []];
    const visitMap = new Map(visits.map((item) => [item._id, item]));
    const orderMap = new Map(orders.map((item) => [item._id, item]));
    return NextResponse.json({
      data: rows.map((row) => {
        const visit = visitMap.get(row.slug);
        const order = orderMap.get(row.slug);
        return serialize(row, {
          visits: visit?.visits ?? 0,
          sessions: visit?.sessions?.length ?? 0,
          orders: order?.orders ?? 0,
          revenue: order?.revenue ?? 0,
        });
      }),
    });
  } catch (error) {
    if (error instanceof HttpError) return jsonError(error.status, error.message);
    return jsonError(500, 'دریافت لینک‌های کمپین ناموفق بود.');
  }
}

export async function POST(req: NextRequest) {
  try {
    const actor = await requirePermission(req, 'orders:write');
    const input = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    const variants = bodyVariants(input?.variants);
    const name = clean(input?.name, 160);
    if (!name || !variants.length)
      return jsonError(400, 'نام کمپین و حداقل یک واریانت الزامی است.');
    const gateway = clean(input?.gateway, 30).toLowerCase();
    if (!gateways.has(gateway)) return jsonError(400, 'درگاه انتخاب‌شده معتبر نیست.');
    const requestedSlug = slug(input?.slug || name) || `campaign-${randomBytes(5).toString('hex')}`;
    await connectMongoose();
    let finalSlug = requestedSlug;
    for (
      let attempt = 0;
      attempt < 5 &&
      (await CampaignLinkModel.exists({ siteKey: currentSiteKey(), slug: finalSlug }));
      attempt += 1
    ) {
      finalSlug = `${requestedSlug}-${randomBytes(3).toString('hex')}`;
    }
    const expiresAt = input?.expiresAt ? new Date(String(input.expiresAt)) : undefined;
    if (expiresAt && Number.isNaN(expiresAt.getTime()))
      return jsonError(400, 'تاریخ انقضا معتبر نیست.');
    const row = await CampaignLinkModel.create({
      siteKey: currentSiteKey(),
      name,
      slug: finalSlug,
      variants,
      coupon: clean(input?.coupon, 40).toUpperCase() || undefined,
      gateway,
      source: clean(input?.source, 120) || 'campaign',
      medium: clean(input?.medium, 120) || 'social',
      expiresAt,
      active: true,
      createdBy: actor?._id ? String(actor._id) : undefined,
    });
    return NextResponse.json({ data: serialize(row.toObject()) }, { status: 201 });
  } catch (error) {
    if (error instanceof HttpError) return jsonError(error.status, error.message);
    return jsonError(400, 'ذخیره لینک کمپین ناموفق بود.');
  }
}

export async function PATCH(req: NextRequest) {
  try {
    await requirePermission(req, 'orders:write');
    const id = clean((await req.json().catch(() => null))?.id, 80);
    if (!id) return jsonError(400, 'شناسهٔ لینک الزامی است.');
    await connectMongoose();
    const row = await CampaignLinkModel.findOneAndUpdate(
      { _id: id, siteKey: currentSiteKey() },
      [{ $set: { active: { $not: '$active' }, updatedAt: '$$NOW' } }],
      { new: true },
    ).lean();
    if (!row) return jsonError(404, 'لینک کمپین پیدا نشد.');
    return NextResponse.json({ data: serialize(row) });
  } catch (error) {
    if (error instanceof HttpError) return jsonError(error.status, error.message);
    return jsonError(400, 'تغییر وضعیت لینک ناموفق بود.');
  }
}

export async function DELETE(req: NextRequest) {
  try {
    await requirePermission(req, 'orders:write');
    const id = req.nextUrl.searchParams.get('id')?.trim();
    if (!id) return jsonError(400, 'شناسهٔ لینک الزامی است.');
    await connectMongoose();
    const row = await CampaignLinkModel.findOneAndDelete({ _id: id, siteKey: currentSiteKey() });
    if (!row) return jsonError(404, 'لینک کمپین پیدا نشد.');
    return NextResponse.json({ data: { id } });
  } catch (error) {
    if (error instanceof HttpError) return jsonError(error.status, error.message);
    return jsonError(400, 'حذف لینک کمپین ناموفق بود.');
  }
}
