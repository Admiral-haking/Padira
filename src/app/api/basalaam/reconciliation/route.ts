import { NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/lib/auth';
import { connectMongoose } from '@/lib/mongoose';
import ProductCreationDestinationResultModel from '@/business/model-access/marketplace/ProductCreationDestinationResult';
import ProductCreationOperationModel from '@/business/model-access/marketplace/ProductCreationOperation';
import { bslGetProduct } from '@/services/basalaam/core';
import { buildBasalamVariantResults } from '@/services/basalaam/product-creation-adapter';
import { summarizeProductCreationOperation } from '@/domain/product-creation/operation';

export const runtime = 'nodejs';
const OPEN_STATUSES = ['pending_reconciliation', 'readback_mismatch', 'timeout_unknown'];

export async function GET(req: NextRequest) {
  await requirePermission(req, 'orders:read');
  await connectMongoose();
  const url = new URL(req.url);
  const vendorId = url.searchParams.get('vendorId')?.trim();
  const rows = await ProductCreationDestinationResultModel.find({
    platform: 'basalaam',
    ...(vendorId ? { vendorId } : {}),
    status: { $in: OPEN_STATUSES },
  })
    .sort({ updatedAt: -1 })
    .limit(Math.min(200, Math.max(1, Number(url.searchParams.get('limit') ?? 50) || 50)))
    .lean();
  return NextResponse.json({
    platform: 'basalaam',
    count: rows.length,
    items: rows,
    readOnly: true,
  });
}

export async function POST(req: NextRequest) {
  await requirePermission(req, 'products:write');
  await connectMongoose();
  const body = (await req.json().catch(() => ({}))) as {
    operationId?: unknown;
    vendorId?: unknown;
  };
  const operationId = String(body.operationId ?? '').trim();
  const vendorId = String(body.vendorId ?? '').trim();
  if (!operationId || !vendorId)
    return NextResponse.json({ error: 'operationId و vendorId الزامی است' }, { status: 400 });

  const rows = await ProductCreationDestinationResultModel.find({
    operationId,
    platform: 'basalaam',
    vendorId,
    status: { $in: OPEN_STATUSES },
  })
    .sort({ createdAt: 1 })
    .lean();
  if (!rows.length)
    return NextResponse.json({ error: 'رکورد قابل بررسی مجدد پیدا نشد' }, { status: 404 });

  const byProduct = new Map<string, typeof rows>();
  for (const row of rows) {
    const key = String(row.targetProductId ?? '');
    const group = byProduct.get(key) ?? [];
    group.push(row);
    byProduct.set(key, group);
  }
  const readbackResults: Array<Record<string, unknown>> = [];
  for (const [targetProductId, group] of byProduct) {
    if (!targetProductId) {
      readbackResults.push(
        ...group.map((row) => ({
          supplierCode: row.supplierCode,
          status: 'pending_reconciliation',
          readbackVerified: false,
          failureCategory: 'target_product_missing',
        })),
      );
      continue;
    }
    try {
      const live = await bslGetProduct(vendorId, Number(targetProductId));
      const results = buildBasalamVariantResults(
        group.map((row) => ({
          ...(row.expected as Record<string, unknown>),
          supplierCode: row.supplierCode,
        })),
        live,
      );
      for (const result of results) {
        const row = group.find((item) => item.supplierCode === result.supplierCode);
        if (!row) continue;
        await ProductCreationDestinationResultModel.updateOne(
          { _id: row._id },
          {
            $set: {
              targetVariantId: result.targetVariantId ?? null,
              observed: result.observed ?? null,
              readbackVerified: result.readbackVerified,
              status: result.status,
              failureCategory: result.failureCategory ?? null,
              reconciliationState: result.readbackVerified ? null : result.status,
              nextRetryAt: null,
            },
          },
        );
      }
      readbackResults.push(...results);
    } catch (error: any) {
      readbackResults.push(
        ...group.map((row) => ({
          supplierCode: row.supplierCode,
          status: 'pending_reconciliation',
          readbackVerified: false,
          failureCategory: 'readback_error',
          error: String(error?.message ?? 'خطای خواندن مجدد باسلام').slice(0, 240),
        })),
      );
    }
  }

  const summary = summarizeProductCreationOperation([
    {
      variants: readbackResults.map((row) => ({
        supplierCode: String(row.supplierCode ?? ''),
        status: String(row.status) as any,
        expected: {},
        readbackVerified: row.readbackVerified === true,
      })),
    },
  ]);
  await ProductCreationOperationModel.updateOne(
    { operationId },
    { $set: { status: summary.status, summary, reconciliationState: summary.status } },
  );
  return NextResponse.json({
    operationId,
    vendorId,
    status: summary.status,
    summary,
    results: readbackResults,
    readOnly: true,
  });
}
