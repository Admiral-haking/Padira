import { NextRequest, NextResponse } from 'next/server';
import { Types } from 'mongoose';

import CategoryModel from '@/business/model-access/catalog/Category';
import { createCategory } from '@/services/catalog/categoryService';
import { connectMongoose } from '@/lib/mongoose';
import { jsonError } from '@/lib/http';
import { requirePermission } from '@/lib/auth';
import { actorFromUser, logAuditLater, requestContext } from '@/observability/audit-log';
import { buildFlexibleSearchRegex } from '@/utils/text';
import { scopedToSite } from '@/services/settings/siteScope';

export const runtime = 'nodejs';

export async function GET(req: NextRequest): Promise<NextResponse> {
  await connectMongoose();
  const params = req.nextUrl.searchParams;
  const q = params.get('q') ?? undefined;
  const parentId = params.get('parentId') ?? undefined;

  const query: Record<string, unknown> = {};
  const searchRegex = buildFlexibleSearchRegex(q);
  if (searchRegex) {
    const regex = searchRegex;
    query.$or = [{ name: regex }, { path: regex }];
  }
  if (parentId) {
    if (parentId === 'root') {
      query.parentId = null;
    } else if (Types.ObjectId.isValid(parentId)) {
      query.parentId = new Types.ObjectId(parentId);
    }
  }

  const categories = await CategoryModel.find(scopedToSite(query))
    .sort({ depth: 1, position: 1, name: 1 })
    .lean({ virtuals: false, getters: false });

  const serialized = categories.map((category) => ({
    id: category._id?.toString() ?? '',
    name: category.name ?? '',
    path: category.path ?? '',
    parentId: category.parentId ? String(category.parentId) : undefined,
    depth: category.depth,
  }));

  return NextResponse.json({ categories: serialized });
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  await connectMongoose();
  const actor = await requirePermission(req, 'catalog:publish');
  let payload: unknown;
  try {
    payload = await req.json();
  } catch {
    return jsonError(400, 'Invalid JSON body');
  }

  try {
    const category = await createCategory(payload);
    const created = category as unknown as Record<string, unknown>;
    logAuditLater({
      action: 'create',
      entity: 'category',
      entityId: created?.id ? String(created.id) : created?._id ? String(created._id) : undefined,
      entityLabel: String(created?.title ?? created?.name ?? ''),
      summary: 'ایجاد دسته‌بندی جدید',
      actor: actorFromUser(actor),
      ...requestContext(req),
    });
    return NextResponse.json({ category }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to create category';
    return jsonError(400, message);
  }
}
