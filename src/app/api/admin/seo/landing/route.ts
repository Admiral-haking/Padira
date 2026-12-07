import { NextRequest, NextResponse } from 'next/server';
import { HttpError, requirePermission } from '@/lib/auth';
import { jsonError } from '@/lib/http';
import { connectMongoose } from '@/lib/mongoose';
import { SeoTaskModel } from '@/business/model-access/seo/SeoTask';
import { generateOccasionLandings } from '@/services/seo/seoEngine';

export const runtime = 'nodejs';
export const maxDuration = 300;

/** Landing pages the engine has generated (draft pages awaiting publish). */
export async function GET(req: NextRequest) {
  try {
    await requirePermission(req, 'catalog:publish');
    await connectMongoose();
    const items = await SeoTaskModel.find({ action: 'landing_page' })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    return NextResponse.json({ items });
  } catch (error) {
    if (error instanceof HttpError) return jsonError(error.status, error.message);
    return jsonError(500, error instanceof Error ? error.message : 'خطا در دریافت صفحات فرود.');
  }
}

/** Generate draft landing pages for upcoming occasions. */
export async function POST(req: NextRequest) {
  try {
    await requirePermission(req, 'catalog:publish');
    const body = await req.json().catch(() => ({}));
    const result = await generateOccasionLandings({ limit: Number(body?.limit) || undefined });
    return NextResponse.json({ data: result });
  } catch (error) {
    if (error instanceof HttpError) return jsonError(error.status, error.message);
    return jsonError(500, error instanceof Error ? error.message : 'خطا در ساخت صفحه فرود.');
  }
}
