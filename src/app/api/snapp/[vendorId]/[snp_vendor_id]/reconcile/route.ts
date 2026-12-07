import { NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/lib/auth';
import { connectMongoose } from '@/lib/mongoose';
import SnapVariantModel from '@/business/model-access/snapp/variants';
import { mapConcurrent, PUSH_CONCURRENCY } from '@/sync/concurrency';
import { snpGetProductDetails } from '@/snapp/api';
import {
  compareSnappProduct,
  getSnappProductCreationCapabilities,
} from '@/services/snapp/product-adapter';

export const runtime = 'nodejs';
type RouteContext = { params: Promise<{ vendorId: string; snp_vendor_id: string }> };

function safeMessage(error: unknown) {
  return String(error instanceof Error ? error.message : error || 'خطای خواندن اسنپ‌شاپ')
    .replace(/token|secret|password|authorization|api[-_]?key/gi, '[REDACTED]')
    .slice(0, 240);
}

export async function POST(req: NextRequest, context: RouteContext) {
  await requirePermission(req, 'products:write');
  await connectMongoose();
  const { vendorId: rawVendorId, snp_vendor_id: rawBranchId } = await context.params;
  const vendorId = decodeURIComponent(rawVendorId);
  const branchId = decodeURIComponent(rawBranchId);
  const body = (await req.json().catch(() => ({}))) as { skus?: unknown };
  const skus = Array.isArray(body.skus)
    ? [...new Set(body.skus.map((sku) => String(sku).trim()).filter(Boolean))].slice(0, 100)
    : undefined;
  const rows = await SnapVariantModel.find({
    vendorId,
    storeId: branchId,
    ...(skus?.length ? { barcode: { $in: skus } } : {}),
  })
    .limit(100)
    .lean();

  if (!rows.length) {
    return NextResponse.json(
      {
        error: 'برای این غرفه و شعبه، واریانت متصل پیدا نشد',
        vendorId,
        branchId,
        readOnly: true,
      },
      { status: 404 },
    );
  }

  const settled = await mapConcurrent(rows, PUSH_CONCURRENCY, async (row) => {
    const expected = {
      sku: String(row.barcode || '').trim(),
      price: Number(row.price),
      stock: Number(row.quantity),
    };
    if (!row.snpProductId) {
      return {
        ...expected,
        status: 'pending_reconciliation',
        readbackVerified: false,
        failureCategory: 'target_product_missing',
      };
    }
    try {
      const live = await snpGetProductDetails(vendorId, branchId, row.snpProductId);
      return compareSnappProduct(expected, live);
    } catch (error) {
      return {
        ...expected,
        targetProductId: String(row.snpProductId),
        status: 'pending_reconciliation',
        readbackVerified: false,
        failureCategory: 'readback_error',
        error: safeMessage(error),
      };
    }
  });
  const results = settled.map((entry, index) => {
    if (entry.status === 'fulfilled') return entry.value as Record<string, unknown>;
    const row = rows[index];
    return {
      sku: String(row.barcode || '').trim(),
      price: Number(row.price),
      stock: Number(row.quantity),
      targetProductId: row.snpProductId ? String(row.snpProductId) : undefined,
      status: 'pending_reconciliation',
      readbackVerified: false,
      failureCategory: 'readback_error',
      error: safeMessage(entry.reason),
    };
  });
  const summary = results.reduce<{
    total: number;
    verified: number;
    pending: number;
    mismatched: number;
    mismatchedFields: { price: number; stock: number; active: number };
  }>(
    (acc, result) => {
      acc.total += 1;
      if (result.readbackVerified) acc.verified += 1;
      else if (result.status === 'readback_mismatch') acc.mismatched += 1;
      else acc.pending += 1;
      const mismatchedFields: Array<'price' | 'stock' | 'active'> = Array.isArray(
        result.mismatchedFields,
      )
        ? result.mismatchedFields.filter(
            (field): field is 'price' | 'stock' | 'active' =>
              field === 'price' || field === 'stock' || field === 'active',
          )
        : [];
      for (const field of mismatchedFields) {
        if (field === 'price' || field === 'stock' || field === 'active')
          acc.mismatchedFields[field] += 1;
      }
      return acc;
    },
    {
      total: 0,
      verified: 0,
      pending: 0,
      mismatched: 0,
      mismatchedFields: { price: 0, stock: 0, active: 0 },
    },
  );
  return NextResponse.json({
    platform: 'snapp',
    vendorId,
    branchId,
    capabilities: getSnappProductCreationCapabilities(vendorId),
    summary,
    results,
    readOnly: true,
  });
}
