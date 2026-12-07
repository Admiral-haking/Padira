type SourceVariant = {
  id: string;
  supplierCode: string;
};

type DigikalaResult = {
  supplier_code?: unknown;
  product_variant_id?: unknown;
  verified?: unknown;
  readback?: { verified?: unknown };
  expected?: { stock?: unknown; priceRial?: unknown };
};

export type DigikalaLinkPlanRow = {
  productId: string;
  variantId: string;
  vendorId: string;
  dgkProductId: number;
  dgkVariantId: number;
  barcode: string;
  quantity: number;
  price: number;
};

export type BasalaamLinkPlanRow = {
  productId: string;
  variantId: string;
  vendorId: string;
  bslProductId: number;
  bslVariantId: number | null;
  barcode: string;
  sku: string;
  quantity: number;
  price: number;
};

function positiveInteger(value: unknown): number | undefined {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : undefined;
}

function nonNegative(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? Math.floor(parsed) : 0;
}

function verified(value: DigikalaResult): boolean {
  return value.verified === true || value.readback?.verified === true;
}

export function buildDigikalaLinkPlan(input: {
  sourceProductId: string;
  vendorId: string;
  remoteProductId: unknown;
  sourceVariants: SourceVariant[];
  results: DigikalaResult[];
}): DigikalaLinkPlanRow[] {
  const productId = positiveInteger(input.remoteProductId);
  if (!productId) return [];
  const byCode = new Map(
    input.sourceVariants
      .map((variant) => [String(variant.supplierCode).trim(), variant] as const)
      .filter(([code]) => Boolean(code)),
  );
  const used = new Set<string>();
  return input.results.flatMap((result) => {
    if (!verified(result)) return [];
    const code = String(result.supplier_code ?? '').trim();
    const source = byCode.get(code);
    const remoteVariantId = positiveInteger(result.product_variant_id);
    if (!source || !remoteVariantId || used.has(source.id)) return [];
    used.add(source.id);
    return [
      {
        productId: input.sourceProductId,
        variantId: source.id,
        vendorId: input.vendorId,
        dgkProductId: productId,
        dgkVariantId: remoteVariantId,
        barcode: code,
        quantity: nonNegative(result.expected?.stock),
        price: Math.floor(nonNegative(result.expected?.priceRial) / 10),
      },
    ];
  });
}

export function buildBasalaamLinkPlan(input: {
  sourceProductId: string;
  vendorId: string;
  remoteProductId: unknown;
  sourceVariants: SourceVariant[];
  readback: unknown;
}): BasalaamLinkPlanRow[] {
  const productId = positiveInteger(input.remoteProductId);
  if (!productId) return [];
  const byCode = new Map(
    input.sourceVariants
      .map((variant) => [String(variant.supplierCode).trim(), variant] as const)
      .filter(([code]) => Boolean(code)),
  );
  const payload = input.readback as any;
  const rows = Array.isArray(payload?.variations)
    ? payload.variations
    : Array.isArray(payload?.variants)
      ? payload.variants
      : Array.isArray(payload?.variant)
        ? payload.variant
        : [];
  const used = new Set<string>();
  return rows.flatMap((row: any) => {
    const code = String(row?.sku ?? row?.supplier_code ?? row?.barcode ?? '').trim();
    const source = byCode.get(code);
    if (!source || used.has(source.id)) return [];
    used.add(source.id);
    return [
      {
        productId: input.sourceProductId,
        variantId: source.id,
        vendorId: input.vendorId,
        bslProductId: productId,
        bslVariantId: positiveInteger(row?.id ?? row?.variant_id) ?? null,
        barcode: code,
        sku: code,
        quantity: nonNegative(row?.stock ?? row?.inventory),
        price: Math.floor(nonNegative(row?.price ?? row?.primary_price) / 10),
      },
    ];
  });
}
