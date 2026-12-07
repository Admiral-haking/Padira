import { NextRequest, NextResponse } from 'next/server';
import { Types, type PipelineStage } from 'mongoose';

import ProductModel from '@/business/model-access/catalog/Product';
import DgkVariantModel from '@/business/model-access/digikala/variants';
import { HttpError, requirePermission } from '@/lib/auth';
import { jsonError } from '@/lib/http';
import { connectMongoose } from '@/lib/mongoose';
import { actorFromUser, logAuditLater, requestContext } from '@/observability/audit-log';
import { logErrorLater } from '@/observability/error-log';
import { getVendors } from '@/services/settings/vendorService';

export const runtime = 'nodejs';

type MissingSellerCodeRow = {
  id: string;
  marketplace: 'digikala';
  vendorId: string;
  productId: string;
  variantId: string;
  productTitle: string;
  productSlug: string;
  variantLabel: string;
  sellerCode: string;
  sellerCodeSource: 'sku' | 'barcode';
  sellerCodeSourcePanel: 'central_catalog';
  sellerCodeSourceLabel: string;
  status: 'missing_in_vendor';
  editHref: string;
  digikalaProductId?: number;
  updatedAt?: string;
};

function normalizeCode(value: unknown): string {
  return String(value ?? '').trim();
}

function isValidSellerCode(value: string): boolean {
  return /^[A-Za-z0-9._-]{2,64}$/.test(value);
}

function variantLabel(attributeValues: unknown): string {
  if (!Array.isArray(attributeValues)) return 'تنوع بدون ویژگی';
  const values = attributeValues
    .map((item) => {
      if (!item || typeof item !== 'object') return '';
      const entry = item as { key?: unknown; value?: unknown };
      const value =
        typeof entry.value === 'object' && entry.value !== null
          ? JSON.stringify(entry.value)
          : String(entry.value ?? '').trim();
      const key = String(entry.key ?? '').trim();
      return [key, value].filter(Boolean).join(': ');
    })
    .filter(Boolean);
  return values.length ? values.join('، ') : 'تنوع بدون ویژگی';
}

function buildRowsPipeline(vendorId: string): PipelineStage[] {
  return [
    { $match: { status: { $ne: 'archived' } } },
    { $unwind: '$variants' },
    { $match: { 'variants.active': { $ne: false } } },
    {
      $addFields: {
        centralSellerCode: {
          $trim: {
            input: {
              $ifNull: [
                '$variants.barcode',
                {
                  $ifNull: ['$variants.sku', ''],
                },
              ],
            },
          },
        },
        centralSellerCodeSource: {
          $cond: [
            {
              $gt: [
                {
                  $strLenCP: {
                    $trim: { input: { $ifNull: ['$variants.barcode', ''] } },
                  },
                },
                0,
              ],
            },
            'barcode',
            'sku',
          ],
        },
      },
    },
    { $match: { centralSellerCode: { $nin: ['', null] } } },
    {
      $lookup: {
        from: 'dgkvariants',
        let: {
          vendorId,
          variantId: '$variants._id',
          sellerCode: '$centralSellerCode',
        },
        pipeline: [
          {
            $match: {
              $expr: {
                $and: [
                  { $eq: ['$vendorId', '$$vendorId'] },
                  {
                    $or: [
                      { $eq: ['$variantId', '$$variantId'] },
                      { $eq: ['$barcode', '$$sellerCode'] },
                      { $eq: ['$sku', '$$sellerCode'] },
                    ],
                  },
                ],
              },
            },
          },
          { $limit: 1 },
        ],
        as: 'vendorMapping',
      },
    },
    {
      $lookup: {
        from: 'dgkvariants',
        let: { vendorId, centralProductId: '$_id' },
        pipeline: [
          {
            $match: {
              $expr: {
                $and: [
                  { $eq: ['$vendorId', '$$vendorId'] },
                  { $eq: ['$productId', '$$centralProductId'] },
                ],
              },
            },
          },
          { $sort: { updatedAt: -1, _id: -1 } },
          { $limit: 1 },
          { $project: { _id: 0, dgkProductId: 1 } },
        ],
        as: 'vendorProductMapping',
      },
    },
    { $match: { 'vendorMapping.0': { $exists: false } } },
    { $sort: { updatedAt: -1, _id: -1, 'variants._id': -1 } },
    { $limit: 500 },
    {
      $project: {
        _id: 0,
        vendorId: { $literal: vendorId },
        productId: { $toString: '$_id' },
        variantId: { $toString: '$variants._id' },
        productTitle: '$title',
        productSlug: '$slug',
        attributeValues: '$variants.attributeValues',
        sellerCode: '$centralSellerCode',
        sellerCodeSource: '$centralSellerCodeSource',
        digikalaProductId: { $arrayElemAt: ['$vendorProductMapping.dgkProductId', 0] },
        updatedAt: 1,
      },
    },
  ];
}

async function loadRowsForVendor(vendorId: string): Promise<MissingSellerCodeRow[]> {
  const rows = await ProductModel.aggregate(buildRowsPipeline(vendorId)).exec();
  return rows.map((row) => {
    const productId = String(row.productId);
    const variantId = String(row.variantId);
    const sellerCode = normalizeCode(row.sellerCode);
    return {
      id: `${vendorId}:${productId}:${variantId}:${sellerCode}`,
      marketplace: 'digikala',
      vendorId,
      productId,
      variantId,
      productTitle: String(row.productTitle ?? ''),
      productSlug: String(row.productSlug ?? ''),
      variantLabel: variantLabel(row.attributeValues),
      sellerCode,
      sellerCodeSource: row.sellerCodeSource === 'barcode' ? 'barcode' : 'sku',
      sellerCodeSourcePanel: 'central_catalog',
      sellerCodeSourceLabel: 'کاتالوگ مرکزی',
      status: 'missing_in_vendor',
      editHref: `/admin/catalog/products/save?id=${encodeURIComponent(productId)}&variantId=${encodeURIComponent(
        variantId,
      )}&source=marketplace-linkage&vendorId=${encodeURIComponent(vendorId)}`,
      digikalaProductId: Number.isFinite(Number(row.digikalaProductId))
        ? Number(row.digikalaProductId)
        : undefined,
      updatedAt: row.updatedAt ? new Date(row.updatedAt).toISOString() : undefined,
    };
  });
}

export async function GET(req: NextRequest) {
  try {
    await requirePermission(req, 'products:read');
    await connectMongoose();

    const vendorFilter = normalizeCode(req.nextUrl.searchParams.get('vendorId'));
    const vendors = vendorFilter ? [vendorFilter] : await getVendors('dgk');
    const uniqueVendors = [...new Set(vendors.map(normalizeCode).filter(Boolean))];

    const entries = await Promise.all(
      uniqueVendors.map(async (vendorId) => [vendorId, await loadRowsForVendor(vendorId)] as const),
    );
    const byVendor = Object.fromEntries(entries);
    const allRows = entries.flatMap(([, rows]) => rows);

    return NextResponse.json({
      marketplace: 'digikala',
      vendors: uniqueVendors,
      byVendor,
      data: allRows,
      stats: {
        total: allRows.length,
        vendors: uniqueVendors.length,
      },
      generatedAt: new Date().toISOString(),
    });
  } catch (error) {
    if (error instanceof HttpError) return jsonError(error.status, error.message);
    logErrorLater({
      category: 'api',
      source: 'admin.marketplace-linkage.missing-seller-codes.get',
      error,
      route: req.nextUrl.pathname,
      method: req.method,
    });
    return jsonError(500, 'Failed to load missing Digikala seller codes');
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requirePermission(req, 'products:read');
    await connectMongoose();
    const body = (await req.json().catch(() => ({}))) as {
      rowId?: string;
      vendorId?: string;
      productId?: string;
      variantId?: string;
      sellerCode?: string;
      action?: string;
    };

    const sellerCode = normalizeCode(body.sellerCode);
    const vendorId = normalizeCode(body.vendorId);
    if (!sellerCode || !vendorId) {
      return jsonError(400, 'vendorId and sellerCode are required');
    }
    if (!isValidSellerCode(sellerCode)) {
      return jsonError(400, 'Invalid sellerCode format');
    }

    const conflictingMapping = await DgkVariantModel.findOne({
      vendorId,
      barcode: sellerCode,
      ...(Types.ObjectId.isValid(String(body.variantId))
        ? { variantId: { $ne: new Types.ObjectId(String(body.variantId)) } }
        : {}),
    })
      .select({ _id: 1, variantId: 1, productId: 1 })
      .lean()
      .exec();

    if (conflictingMapping) {
      return jsonError(409, 'sellerCode already exists in this marketplace account');
    }

    logAuditLater({
      action: 'other',
      entity: 'digikalaSellerCodeMapping',
      entityId: body.rowId ?? `${vendorId}:${body.variantId ?? body.productId ?? sellerCode}`,
      entityLabel: sellerCode,
      summary: `کپی کد حسابداری برای حساب دیجی‌کالا ${vendorId}`,
      actor: actorFromUser(user),
      ...requestContext(req),
      metadata: {
        marketplace: 'digikala',
        vendorId,
        productId: Types.ObjectId.isValid(String(body.productId))
          ? String(body.productId)
          : undefined,
        variantId: Types.ObjectId.isValid(String(body.variantId))
          ? String(body.variantId)
          : undefined,
        sellerCode,
        action: body.action ?? 'copy',
      },
      severity: 'low',
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof HttpError) return jsonError(error.status, error.message);
    logErrorLater({
      category: 'api',
      source: 'admin.marketplace-linkage.missing-seller-codes.post',
      error,
      route: req.nextUrl.pathname,
      method: req.method,
    });
    return jsonError(500, 'Failed to audit seller code copy');
  }
}
