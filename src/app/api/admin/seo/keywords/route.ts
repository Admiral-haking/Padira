import { NextRequest, NextResponse } from 'next/server';
import { HttpError, requirePermission } from '@/lib/auth';
import { jsonError } from '@/lib/http';
import { connectMongoose } from '@/lib/mongoose';
import { SeoKeywordModel } from '@/business/model-access/seo/SeoKeyword';
import { refreshTrends } from '@/services/seo/trendEngine';

export const runtime = 'nodejs';
export const maxDuration = 120;

export async function GET(req: NextRequest) {
  try {
    await requirePermission(req, 'catalog:publish');
    await connectMongoose();
    const items = await SeoKeywordModel.find({ active: true })
      .sort({ score: -1 })
      .limit(100)
      .lean();
    return NextResponse.json({ items });
  } catch (error) {
    if (error instanceof HttpError) return jsonError(error.status, error.message);
    return jsonError(500, error instanceof Error ? error.message : 'خطا در دریافت کلمات کلیدی.');
  }
}

/** Force a trend refresh from the admin dashboard. */
export async function POST(req: NextRequest) {
  try {
    await requirePermission(req, 'catalog:publish');
    const result = await refreshTrends();
    return NextResponse.json({ data: result });
  } catch (error) {
    if (error instanceof HttpError) return jsonError(error.status, error.message);
    return jsonError(500, error instanceof Error ? error.message : 'خطا در بروزرسانی ترندها.');
  }
}
