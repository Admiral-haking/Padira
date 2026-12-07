import { NextRequest, NextResponse } from 'next/server';
import { Types } from 'mongoose';

import { HttpError, requireAuth } from '@/lib/auth';
import { jsonError } from '@/lib/http';
import { connectMongoose } from '@/lib/mongoose';
import UserModel from '@/business/model-access/User';
import { loadProductCardsByIds } from '@/views/store/components/product-loader';

export const runtime = 'nodejs';

async function requireUserId(req: NextRequest): Promise<string | NextResponse> {
  try {
    const auth = requireAuth(req);
    if (!Types.ObjectId.isValid(auth.sub)) {
      return jsonError(401, 'Unauthorized');
    }
    return auth.sub;
  } catch (err) {
    if (err instanceof HttpError) {
      return jsonError(err.status, err.message);
    }
    throw err;
  }
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  const userId = await requireUserId(req);
  if (userId instanceof NextResponse) return userId;

  await connectMongoose();
  const user = await UserModel.findById(userId).select({ wishlistProductIds: 1 }).lean();
  if (!user) {
    return jsonError(404, 'User not found');
  }

  const ids = Array.isArray(user.wishlistProductIds)
    ? user.wishlistProductIds
        .map((value) => value.toString())
        .filter((value) => Types.ObjectId.isValid(value))
    : [];
  if (ids.length === 0) {
    return NextResponse.json({ products: [] });
  }

  // Must go through the shared helper, not a plain `find()`: card pricing is
  // derived by the aggregation's compute stages, and lean documents lack those
  // fields entirely. It also keeps the saved order and scopes to the site.
  const products = await loadProductCardsByIds(ids);
  return NextResponse.json({ products });
}
