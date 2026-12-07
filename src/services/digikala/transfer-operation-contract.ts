import { createHash } from 'node:crypto';

import {
  missingRequiredDigikalaSizeGuideFields,
  type DigikalaSizeGuideField,
} from './creation-contract';

export type DigikalaTransferOperationStatus =
  | 'draft'
  | 'needs_input'
  | 'ready'
  | 'queued'
  | 'running'
  | 'pending_reconciliation'
  | 'succeeded'
  | 'partial'
  | 'failed'
  | 'cancelled'
  | 'blocked';

export type DigikalaTransferStage =
  | 'checking_destination'
  | 'waiting_for_input'
  | 'waiting_for_worker'
  | 'assigning_product'
  | 'creating_variants'
  | 'reading_back'
  | 'finished';

export type DigikalaTransferPreflight = {
  checkedAt: string;
  canSell: boolean;
  variantTheme: string;
  themes?: Array<Record<string, unknown>>;
  rulesDeferredUntilAssignment?: boolean;
  sizeGuide: {
    required: boolean;
    fields: DigikalaSizeGuideField[];
  };
  warning?: string;
};

export type DigikalaTransferOperationVariant = Record<string, unknown> & {
  product_variant_id?: unknown;
  supplier_code?: unknown;
  price?: unknown;
  stock?: unknown;
  active?: unknown;
  size_guide?: unknown;
  sizes?: unknown;
  sizeGuide?: unknown;
  theme_values?: unknown;
};

export type DigikalaTransferPreflightIssue = {
  variantKey?: string;
  field: string;
  code: 'destination_rules_unavailable' | 'destination_not_allowed' | 'size_guide_incomplete';
  message: string;
};

function sizeGuideAppliesToVariantTheme(variantTheme: unknown): boolean {
  const normalized = String(variantTheme ?? '')
    .trim()
    .toLowerCase();
  // Older stored preflight records may not contain a theme. Keep their
  // conservative behaviour, while explicit colour-only and no-size products
  // must not inherit a generic size-guide requirement from the destination.
  return !normalized || normalized === 'sized';
}

function stableSerialize(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableSerialize).join(',')}]`;
  return `{${Object.entries(value as Record<string, unknown>)
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([key, entry]) => `${JSON.stringify(key)}:${stableSerialize(entry)}`)
    .join(',')}}`;
}

export function digikalaTransferVariantKey(
  variant: DigikalaTransferOperationVariant,
  index = 0,
): string {
  return (
    String(variant.supplier_code ?? '').trim() ||
    String(variant.product_variant_id ?? '').trim() ||
    `variant-${index + 1}`
  );
}

export function buildDigikalaTransferOperationFingerprint(input: {
  sourceVendorId?: string;
  targetVendorId: string;
  productId: string;
  variants: DigikalaTransferOperationVariant[];
  packageDimensions?: Record<string, unknown>;
}): string {
  const signature = {
    version: 1,
    sourceVendorId: String(input.sourceVendorId ?? '').trim(),
    targetVendorId: String(input.targetVendorId).trim(),
    productId: String(input.productId).trim(),
    variants: input.variants.map((variant, index) => ({
      index,
      key: digikalaTransferVariantKey(variant, index),
      productVariantId: String(variant.product_variant_id ?? ''),
      price: Number(variant.price ?? 0),
      stock: Number(variant.stock ?? 0),
      active: variant.active === undefined ? null : Boolean(variant.active),
      sizeGuide: variant.size_guide ?? variant.sizeGuide ?? variant.sizes ?? null,
    })),
    packageDimensions: input.packageDimensions ?? null,
  };
  return createHash('sha256').update(stableSerialize(signature)).digest('hex');
}

export function buildDigikalaTransferOperationRequestKey(input: {
  sourceVendorId?: string;
  targetVendorId: string;
  productId: string;
  variants: DigikalaTransferOperationVariant[];
  packageDimensions?: Record<string, unknown>;
  retryOf?: string;
}): string {
  const productId = String(input.productId).trim();
  const targetVendorId = String(input.targetVendorId).trim();
  if (!/^\d+$/.test(productId)) throw new Error('product_id_invalid');
  if (!targetVendorId) throw new Error('target_vendor_required');
  if (!input.variants.length) throw new Error('transfer_variants_required');
  const retryScope = input.retryOf ? `:retry-of:${String(input.retryOf).trim()}` : '';
  return `site:digikala-transfer-operation:${targetVendorId}:${productId}:${buildDigikalaTransferOperationFingerprint(input)}${retryScope}`;
}

export function validateDigikalaTransferPreflight(input: {
  preflight: DigikalaTransferPreflight;
  variants: DigikalaTransferOperationVariant[];
}): DigikalaTransferPreflightIssue[] {
  const issues: DigikalaTransferPreflightIssue[] = [];
  if (input.preflight.warning && !input.preflight.rulesDeferredUntilAssignment) {
    issues.push({
      field: 'destination_rules',
      code: 'destination_rules_unavailable',
      message: input.preflight.warning,
    });
  }
  if (!input.preflight.canSell) {
    issues.push({
      field: 'targetVendorId',
      code: 'destination_not_allowed',
      message: 'فروشنده مقصد مجاز به فروش این کالا نیست.',
    });
  }
  if (
    input.preflight.sizeGuide.required &&
    sizeGuideAppliesToVariantTheme(input.preflight.variantTheme)
  ) {
    input.variants.forEach((variant, index) => {
      const missing = missingRequiredDigikalaSizeGuideFields(
        input.preflight.sizeGuide.fields,
        variant.size_guide ?? variant.sizeGuide ?? variant.sizes ?? variant.theme_values,
      );
      if (!missing.length) return;
      issues.push({
        variantKey: digikalaTransferVariantKey(variant, index),
        field: 'size_guide',
        code: 'size_guide_incomplete',
        message: `راهنمای سایز برای ${missing.length} فیلد اجباری کامل نیست.`,
      });
    });
  }
  return issues;
}

export function safeToRetryDigikalaTransfer(input: {
  status: string;
  created?: unknown;
  sent?: unknown;
  readback?: unknown;
}): boolean {
  if (['queued', 'accepted', 'cancelled', 'validation_failed', 'blocked'].includes(input.status))
    return true;
  if (input.sent === false || input.created === 'validation_failed') return true;
  if (
    ['pending_reconciliation', 'timeout_unknown', 'running'].includes(input.status) ||
    input.created === 'readback_pending' ||
    input.created === 'readback_mismatch'
  )
    return false;
  const readback =
    input.readback && typeof input.readback === 'object'
      ? (input.readback as Record<string, unknown>)
      : undefined;
  return readback?.verified === true ? false : input.status === 'failed' && input.sent !== true;
}

export function digikalaTransferStageForStatus(status: string): DigikalaTransferStage {
  if (status === 'draft' || status === 'needs_input') return 'waiting_for_input';
  if (status === 'accepted' || status === 'queued' || status === 'ready')
    return 'waiting_for_worker';
  if (status === 'running') return 'creating_variants';
  if (status === 'pending_reconciliation' || status === 'timeout_unknown') return 'reading_back';
  return 'finished';
}
