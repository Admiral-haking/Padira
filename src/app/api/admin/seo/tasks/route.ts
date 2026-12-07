import { NextRequest, NextResponse } from 'next/server';
import { HttpError, requirePermission } from '@/lib/auth';
import { jsonError } from '@/lib/http';
import { connectMongoose } from '@/lib/mongoose';
import { SeoTaskModel } from '@/business/model-access/seo/SeoTask';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  try {
    await requirePermission(req, 'catalog:publish');
    await connectMongoose();
    const params = req.nextUrl.searchParams;
    const limit = Math.min(Math.max(Number(params.get('limit')) || 50, 1), 200);
    const status = params.get('status');
    const filter = status ? { status } : {};
    const items = await SeoTaskModel.find(filter).sort({ createdAt: -1 }).limit(limit).lean();
    return NextResponse.json({ items });
  } catch (error) {
    if (error instanceof HttpError) return jsonError(error.status, error.message);
    return jsonError(500, error instanceof Error ? error.message : 'خطا در دریافت اقدامات سئو.');
  }
}
