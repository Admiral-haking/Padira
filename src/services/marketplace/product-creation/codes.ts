import 'server-only';

import BarcodeModel from '@/business/model-access/barcode';
import ProductModel from '@/business/model-access/catalog/Product';
import { connectMongoose } from '@/lib/mongoose';
import { buildCodeAssignments, type CodeAssignment } from './codes-contract';

function normalizePrefix(value: unknown): string {
  return typeof value === 'string' ? value.trim().toUpperCase() : '';
}

function formatAccountingCode(prefix: string, value: number): string {
  return `${prefix}-${value.toString().padStart(6, '0')}`;
}

export type ReserveProductCodesResult = {
  status: 'assigned' | 'partial' | 'unchanged' | 'not_found';
  sourceProductId: string;
  prefix: string;
  reserved: number;
  assigned: CodeAssignment[];
  skippedVariantIds: string[];
};

/**
 * Reserve a range from the existing accounting-code counter, then assign codes
 * with narrow conditional updates. The conditional filter protects a barcode
 * written by another editor and never rewrites inventory or the whole Product.
 */
export async function reserveAndAssignProductVariantCodes(input: {
  sourceProductId: string;
  prefix: string;
  variantIds?: string[];
}): Promise<ReserveProductCodesResult> {
  await connectMongoose();
  const sourceProductId = String(input.sourceProductId ?? '').trim();
  const prefix = normalizePrefix(input.prefix);
  const product = sourceProductId
    ? await ProductModel.findById(sourceProductId, { variants: 1 }).lean()
    : null;
  if (!product) {
    return {
      status: 'not_found',
      sourceProductId,
      prefix,
      reserved: 0,
      assigned: [],
      skippedVariantIds: [],
    };
  }

  const selected = new Set(
    (input.variantIds ?? []).map((value) => String(value).trim()).filter(Boolean),
  );
  const variants = (product.variants ?? [])
    .map((variant: any) => ({
      id: String(variant?._id ?? '').trim(),
      supplierCode: String(variant?.barcode ?? '').trim(),
    }))
    .filter((variant) => variant.id && (!selected.size || selected.has(variant.id)));
  const missing = variants.filter((variant) => !variant.supplierCode);
  if (!prefix || !missing.length) {
    return {
      status: 'unchanged',
      sourceProductId,
      prefix,
      reserved: 0,
      assigned: [],
      skippedVariantIds: [],
    };
  }

  const previous = await BarcodeModel.findOneAndUpdate(
    { prefix },
    { $inc: { last: missing.length } },
    { new: false, runValidators: true },
  ).lean();
  if (!previous) {
    throw new Error('پیشوند کد فروشنده پیدا نشد');
  }

  const start = Math.max(0, Number(previous.last) || 0) + 1;
  const codes = Array.from({ length: missing.length }, (_, index) =>
    formatAccountingCode(prefix, start + index),
  );
  const assignments = buildCodeAssignments({ variants, codes });
  const assigned: CodeAssignment[] = [];
  const skippedVariantIds: string[] = [];
  for (const assignment of assignments) {
    const update = await ProductModel.updateOne(
      {
        _id: sourceProductId,
        variants: {
          $elemMatch: {
            _id: assignment.variantId,
            $or: [{ barcode: { $exists: false } }, { barcode: '' }, { barcode: null }],
          },
        },
      },
      { $set: { 'variants.$.barcode': assignment.code } },
    );
    if (update.modifiedCount === 1) assigned.push(assignment);
    else skippedVariantIds.push(assignment.variantId);
  }

  return {
    status:
      assigned.length === missing.length ? 'assigned' : assigned.length ? 'partial' : 'unchanged',
    sourceProductId,
    prefix,
    reserved: codes.length,
    assigned,
    skippedVariantIds,
  };
}
