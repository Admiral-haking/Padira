import { NextRequest, NextResponse } from 'next/server';
import { HttpError, requirePermission } from '@/lib/auth';
import { jsonError } from '@/lib/http';
import { connectMongoose } from '@/lib/mongoose';
import { SeoTaskModel } from '@/business/model-access/seo/SeoTask';
import { generateBodySuggestions } from '@/services/seo/seoEngine';

export const runtime = 'nodejs';
export const maxDuration = 300;

/** Pending suggestions (body rewrites, FAQ, noindex, landing pages) awaiting approval. */
export async function GET(req: NextRequest) {
  try {
    await requirePermission(req, 'catalog:publish');
    await connectMongoose();
    const items = await SeoTaskModel.find({
      action: { $in: ['rewrite_body', 'generate_faq', 'noindex_page', 'landing_page'] },
      status: 'suggested',
    })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    return NextResponse.json({ items });
  } catch (error) {
    if (error instanceof HttpError) return jsonError(error.status, error.message);
    return jsonError(500, error instanceof Error ? error.message : 'خطا در دریافت پیشنهادها.');
  }
}

/** Generate a fresh batch of body-rewrite suggestions. */
export async function POST(req: NextRequest) {
  try {
    await requirePermission(req, 'catalog:publish');
    const body = await req.json().catch(() => ({}));
    const result = await generateBodySuggestions({
      batchSize: Number(body?.batchSize) || undefined,
    });
    return NextResponse.json({ data: result });
  } catch (error) {
    if (error instanceof HttpError) return jsonError(error.status, error.message);
    return jsonError(500, error instanceof Error ? error.message : 'خطا در تولید پیشنهاد.');
  }
}
