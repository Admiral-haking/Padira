import { NextRequest, NextResponse } from 'next/server';
import { Types } from 'mongoose';

import { connectMongoose } from '@/lib/mongoose';
import { jsonError } from '@/lib/http';
import { HttpError, requireAuth } from '@/lib/auth';
import UserModel from '@/business/model-access/User';

export const runtime = 'nodejs';

function uniqueValidIds(values: unknown[]): string[] {
  return Array.from(
    new Set(
      values
        .filter((value): value is string => typeof value === 'string')
        .map((value) => value.trim())
        .filter((value) => Types.ObjectId.isValid(value)),
    ),
  );
}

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

  const wishlistProductIds = Array.isArray(user.wishlistProductIds)
    ? user.wishlistProductIds.map((value) => value.toString())
    : [];

  return NextResponse.json({ wishlistProductIds });
}

export async function PUT(req: NextRequest): Promise<NextResponse> {
  const userId = await requireUserId(req);
  if (userId instanceof NextResponse) return userId;

  let payload: unknown;
  try {
    payload = await req.json();
  } catch {
    return jsonError(400, 'Invalid JSON body');
  }

  const rawList =
    payload &&
    typeof payload === 'object' &&
    Array.isArray((payload as { wishlistProductIds?: unknown[] }).wishlistProductIds)
      ? (payload as { wishlistProductIds: unknown[] }).wishlistProductIds
      : null;
  if (!rawList) {
    return jsonError(400, 'wishlistProductIds must be an array');
  }

  const ids = uniqueValidIds(rawList).slice(0, 200);

  await connectMongoose();
  const user = await UserModel.findByIdAndUpdate(
    userId,
    {
      $set: {
        wishlistProductIds: ids.map((id) => new Types.ObjectId(id)),
      },
    },
    { new: true },
  )
    .select({ wishlistProductIds: 1 })
    .lean();

  if (!user) {
    return jsonError(404, 'User not found');
  }

  return NextResponse.json({
    wishlistProductIds: Array.isArray(user.wishlistProductIds)
      ? user.wishlistProductIds.map((value) => value.toString())
      : [],
  });
}
