import { NextRequest, NextResponse } from 'next/server';
import { type PipelineStage } from 'mongoose';

import ProductModel from '@/business/model-access/catalog/Product';
import { HttpError, requirePermission } from '@/lib/auth';
import { jsonError } from '@/lib/http';
import { connectMongoose } from '@/lib/mongoose';
import { logErrorLater } from '@/observability/error-log';
import DgkVariantModel from '@/business/model-access/digikala/variants';
import BslVariantModel from '@/business/model-access/basalaam/variants';
import SnapVariantModel from '@/business/model-access/snapp/variants';

export const runtime = 'nodejs';

type IssueRow = {
  id: string;
  service: 'digikala' | 'basalaam' | 'snapp';
  issue:
    | 'missing_seller_code'
    | 'unlinked_to_site'
    | 'basalaam_without_digikala'
    | 'snapp_without_digikala';
  vendorId: string;
  displayName: string;
  barcode?: string;
  sku?: string;
  productId?: string;
  variantId?: string;
  serviceProductId?: string;
  serviceVariantId?: string;
  quantity?: number;
  updatedAt?: string;
  siteProductTitle?: string;
  siteProductSlug?: string;
  linkageIssue?: string;
};

function projectSiteLookupsPipeline(): PipelineStage[] {
  return [
    {
      $lookup: {
        from: 'products',
        localField: 'productId',
        foreignField: '_id',
        as: 'siteProduct',
      },
    },
    { $unwind: { path: '$siteProduct', preserveNullAndEmptyArrays: true } },
    {
      $project: {
        _id: { $toString: '$_id' },
        vendorId: 1,
        displayName: 1,
        barcode: 1,
        sku: 1,
        quantity: 1,
        updatedAt: 1,
        linkageIssue: 1,
        productId: {
          $cond: [{ $ifNull: ['$productId', false] }, { $toString: '$productId' }, undefined],
        },
        variantId: {
          $cond: [{ $ifNull: ['$variantId', false] }, { $toString: '$variantId' }, undefined],
        },
        siteProductTitle: '$siteProduct.title',
        siteProductSlug: '$siteProduct.slug',
      },
    },
  ];
}

async function getDigikalaIssues(): Promise<IssueRow[]> {
  const [missingSellerCode, unlinkedToSite] = await Promise.all([
    DgkVariantModel.aggregate([
      { $match: { $or: [{ barcode: { $exists: false } }, { barcode: null }, { barcode: '' }] } },
      ...projectSiteLookupsPipeline(),
      {
        $addFields: {
          service: 'digikala',
          issue: 'missing_seller_code',
          serviceProductId: { $toString: '$dgkProductId' },
          serviceVariantId: { $toString: '$dgkVariantId' },
        },
      },
    ]),
    DgkVariantModel.aggregate([
      { $match: { $or: [{ variantId: { $exists: false } }, { variantId: null }] } },
      ...projectSiteLookupsPipeline(),
      {
        $addFields: {
          service: 'digikala',
          issue: 'unlinked_to_site',
          serviceProductId: { $toString: '$dgkProductId' },
          serviceVariantId: { $toString: '$dgkVariantId' },
        },
      },
    ]),
  ]);

  return [...missingSellerCode, ...unlinkedToSite] as IssueRow[];
}

async function getBasalaamIssues(): Promise<IssueRow[]> {
  const [missingSellerCode, unlinkedToSite, withoutDigikala] = await Promise.all([
    BslVariantModel.aggregate([
      {
        $match: {
          $and: [
            {
              $or: [{ barcode: { $exists: false } }, { barcode: null }, { barcode: '' }],
            },
            {
              $or: [{ sku: { $exists: false } }, { sku: null }, { sku: '' }],
            },
          ],
        },
      },
      ...projectSiteLookupsPipeline(),
      {
        $addFields: {
          service: 'basalaam',
          issue: 'missing_seller_code',
          serviceProductId: { $toString: '$bslProductId' },
          serviceVariantId: {
            $cond: [
              { $ifNull: ['$bslVariantId', false] },
              { $toString: '$bslVariantId' },
              undefined,
            ],
          },
        },
      },
    ]),
    BslVariantModel.aggregate([
      { $match: { $or: [{ variantId: { $exists: false } }, { variantId: null }] } },
      ...projectSiteLookupsPipeline(),
      {
        $addFields: {
          service: 'basalaam',
          issue: 'unlinked_to_site',
          serviceProductId: { $toString: '$bslProductId' },
          serviceVariantId: {
            $cond: [
              { $ifNull: ['$bslVariantId', false] },
              { $toString: '$bslVariantId' },
              undefined,
            ],
          },
        },
      },
    ]),
    BslVariantModel.aggregate([
      {
        $match: {
          $or: [{ variantId: { $ne: null } }, { barcode: { $nin: ['', null] } }],
        },
      },
      {
        $lookup: {
          from: 'dgkvariants',
          let: { vid: '$variantId', bc: '$barcode' },
          pipeline: [
            {
              $match: {
                $expr: {
                  $or: [
                    { $and: [{ $ne: ['$$vid', null] }, { $eq: ['$variantId', '$$vid'] }] },
                    { $and: [{ $ne: ['$$bc', ''] }, { $eq: ['$barcode', '$$bc'] }] },
                  ],
                },
              },
            },
            { $limit: 1 },
          ],
          as: 'dgkLink',
        },
      },
      { $match: { 'dgkLink.0': { $exists: false } } },
      ...projectSiteLookupsPipeline(),
      {
        $addFields: {
          service: 'basalaam',
          issue: 'basalaam_without_digikala',
          serviceProductId: { $toString: '$bslProductId' },
          serviceVariantId: {
            $cond: [
              { $ifNull: ['$bslVariantId', false] },
              { $toString: '$bslVariantId' },
              undefined,
            ],
          },
        },
      },
    ]),
  ]);

  return [...missingSellerCode, ...unlinkedToSite, ...withoutDigikala] as IssueRow[];
}

async function getSnappIssues(): Promise<IssueRow[]> {
  const [missingSellerCode, unlinkedToSite, withoutDigikala] = await Promise.all([
    SnapVariantModel.aggregate([
      { $match: { $or: [{ barcode: { $exists: false } }, { barcode: null }, { barcode: '' }] } },
      ...projectSiteLookupsPipeline(),
      {
        $addFields: {
          service: 'snapp',
          issue: 'missing_seller_code',
          serviceProductId: '$snpProductId',
          serviceVariantId: '$snpProductId',
        },
      },
    ]),
    SnapVariantModel.aggregate([
      { $match: { $or: [{ variantId: { $exists: false } }, { variantId: null }] } },
      ...projectSiteLookupsPipeline(),
      {
        $addFields: {
          service: 'snapp',
          issue: 'unlinked_to_site',
          serviceProductId: '$snpProductId',
          serviceVariantId: '$snpProductId',
        },
      },
    ]),
    SnapVariantModel.aggregate([
      {
        $match: {
          $or: [{ variantId: { $ne: null } }, { barcode: { $nin: ['', null] } }],
        },
      },
      {
        $lookup: {
          from: 'dgkvariants',
          let: { vid: '$variantId', bc: '$barcode' },
          pipeline: [
            {
              $match: {
                $expr: {
                  $or: [
                    { $and: [{ $ne: ['$$vid', null] }, { $eq: ['$variantId', '$$vid'] }] },
                    { $and: [{ $ne: ['$$bc', ''] }, { $eq: ['$barcode', '$$bc'] }] },
                  ],
                },
              },
            },
            { $limit: 1 },
          ],
          as: 'dgkLink',
        },
      },
      { $match: { 'dgkLink.0': { $exists: false } } },
      ...projectSiteLookupsPipeline(),
      {
        $addFields: {
          service: 'snapp',
          issue: 'snapp_without_digikala',
          serviceProductId: '$snpProductId',
          serviceVariantId: '$snpProductId',
        },
      },
    ]),
  ]);

  return [...missingSellerCode, ...unlinkedToSite, ...withoutDigikala] as IssueRow[];
}

export async function GET(req: NextRequest) {
  try {
    await requirePermission(req, 'products:read');
    await connectMongoose();

    const [digikala, basalaam, snapp] = await Promise.all([
      getDigikalaIssues(),
      getBasalaamIssues(),
      getSnappIssues(),
    ]);

    const all = [...digikala, ...basalaam, ...snapp].sort((a, b) => {
      const left = new Date(b.updatedAt ?? 0).getTime();
      const right = new Date(a.updatedAt ?? 0).getTime();
      return left - right;
    });

    const byService = {
      digikala,
      basalaam,
      snapp,
    };

    const stats = {
      total: all.length,
      digikala: digikala.length,
      basalaam: basalaam.length,
      snapp: snapp.length,
      missingSellerCode: all.filter((item) => item.issue === 'missing_seller_code').length,
      unlinkedToSite: all.filter((item) => item.issue === 'unlinked_to_site').length,
      withoutDigikala: all.filter((item) => item.issue.endsWith('_without_digikala')).length,
    };

    return NextResponse.json({
      data: all,
      byService,
      stats,
      generatedAt: new Date().toISOString(),
    });
  } catch (error) {
    if (error instanceof HttpError) return jsonError(error.status, error.message);
    logErrorLater({
      category: 'api',
      source: 'admin.marketplace-linkage.get',
      error,
      route: req.nextUrl.pathname,
      method: req.method,
    });
    return jsonError(500, 'Failed to load marketplace linkage issues');
  }
}
