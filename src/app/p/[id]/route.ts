import { NextRequest, NextResponse } from 'next/server';
import { Types } from 'mongoose';

import ProductModel from '@/business/model-access/catalog/Product';
import { connectMongoose } from '@/lib/mongoose';

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(req: NextRequest, context: RouteContext): Promise<NextResponse> {
  const { id } = await context.params;
  if (!Types.ObjectId.isValid(id)) {
    return NextResponse.redirect(new URL('/store', req.url), 307);
  }

  await connectMongoose();
  const product = await ProductModel.findById(id).select({ slug: 1 }).lean();
  const slug = typeof product?.slug === 'string' ? product.slug.trim() : '';
  if (!slug) {
    return NextResponse.redirect(new URL('/store', req.url), 307);
  }

  return NextResponse.redirect(new URL(`/product/${slug}`, req.url), 307);
}
