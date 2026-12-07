import 'server-only';

import { connectMongoose } from '@/lib/mongoose';
import ProductModel from '@/business/model-access/catalog/Product';
import DgkVariantModel from '@/business/model-access/digikala/variants';
import BslVariantModel from '@/business/model-access/basalaam/variants';
import {
  buildBasalaamLinkPlan,
  buildDigikalaLinkPlan,
  type BasalaamLinkPlanRow,
  type DigikalaLinkPlanRow,
} from './linkage-contract';

type LocalVariantIdentity = { id: string; supplierCode: string };

async function loadLocalVariantIdentities(sourceProductId?: string): Promise<{
  title: string;
  variants: LocalVariantIdentity[];
} | null> {
  if (!sourceProductId) return null;
  await connectMongoose();
  const product = await ProductModel.findById(sourceProductId, { title: 1, variants: 1 }).lean();
  if (!product) return null;
  return {
    title: String(product.title ?? ''),
    variants: (product.variants ?? [])
      .map((variant: any) => ({
        id: String(variant?._id ?? ''),
        supplierCode: String(variant?.barcode ?? variant?.sku ?? '').trim(),
      }))
      .filter((variant) => Boolean(variant.id && variant.supplierCode)),
  };
}

export async function persistDigikalaProductCreationLinkage(input: {
  sourceProductId?: string;
  vendorId: string;
  remoteProductId: unknown;
  results: Array<Record<string, unknown>>;
}) {
  const source = await loadLocalVariantIdentities(input.sourceProductId);
  if (!source) return { status: 'skipped' as const, linked: 0, reason: 'source_product_missing' };
  const plan = buildDigikalaLinkPlan({
    sourceProductId: input.sourceProductId!,
    vendorId: input.vendorId,
    remoteProductId: input.remoteProductId,
    sourceVariants: source.variants,
    results: input.results as any,
  });
  if (!plan.length)
    return { status: 'partial' as const, linked: 0, reason: 'verified_variant_missing' };
  await DgkVariantModel.bulkWrite(
    plan.map((row) => digikalaOperation(row, source.title)),
    {
      ordered: false,
    },
  );
  return { status: 'linked' as const, linked: plan.length };
}

export async function persistBasalaamProductCreationLinkage(input: {
  sourceProductId?: string;
  vendorId: string;
  remoteProductId: unknown;
  readback: unknown;
}) {
  const source = await loadLocalVariantIdentities(input.sourceProductId);
  if (!source) return { status: 'skipped' as const, linked: 0, reason: 'source_product_missing' };
  const plan = buildBasalaamLinkPlan({
    sourceProductId: input.sourceProductId!,
    vendorId: input.vendorId,
    remoteProductId: input.remoteProductId,
    sourceVariants: source.variants,
    readback: input.readback,
  });
  if (!plan.length)
    return { status: 'partial' as const, linked: 0, reason: 'readback_variant_missing' };
  await BslVariantModel.bulkWrite(
    plan.map((row) => basalaamOperation(row, source.title)),
    {
      ordered: false,
    },
  );
  return { status: 'linked' as const, linked: plan.length };
}

function digikalaOperation(row: DigikalaLinkPlanRow, title: string) {
  return {
    updateOne: {
      filter: { vendorId: row.vendorId, dgkVariantId: row.dgkVariantId },
      update: {
        $set: {
          productId: row.productId,
          variantId: row.variantId,
          barcode: row.barcode,
          dgkProductId: row.dgkProductId,
          quantity: row.quantity,
          displayName: title,
          productUrl: `https://www.digikala.com/product/dkp-${row.dgkProductId}`,
          vendorId: row.vendorId,
          price: row.price,
          active: true,
          linkageIssue: undefined,
        },
      },
      upsert: true,
    },
  };
}

function basalaamOperation(row: BasalaamLinkPlanRow, title: string) {
  return {
    updateOne: {
      filter: {
        vendorId: row.vendorId,
        bslProductId: row.bslProductId,
        bslVariantId: row.bslVariantId,
      },
      update: {
        $set: {
          productId: row.productId,
          variantId: row.variantId,
          barcode: row.barcode,
          sku: row.sku,
          bslProductId: row.bslProductId,
          bslVariantId: row.bslVariantId,
          quantity: row.quantity,
          displayName: title,
          vendorId: row.vendorId,
          price: row.price,
          linkageIssue: undefined,
        },
      },
      upsert: true,
    },
  };
}
