import {
  missingRequiredDigikalaSizeGuideFields,
  buildDigikalaThemeValueIndex,
  resolveDigikalaThemeValueId,
} from './creation-contract';
import type { DigikalaCreationRules } from './creation-contract';
import type { DigikalaTransferSourceSnapshot } from './transfer-source-snapshot';
import { validateDigikalaPackageDimensions } from './transfer-form-validation';
import { pickDigikalaSellerCode } from './supplier-code';

export type DigikalaCanonicalThemeValue = {
  theme_id: number;
  theme_value_id: number;
  theme_type?: string;
  label?: string;
  label_en?: string;
};

export type DigikalaTransferFieldIssue = {
  scope: 'product' | 'variant';
  variantKey?: string;
  field: string;
  message: string;
};

export type DigikalaTransferPlan = {
  state: 'ready' | 'needs_input' | 'blocked';
  sourceSnapshotId?: string;
  sourceFingerprint: string;
  product: Record<string, unknown>;
  variants: Array<Record<string, unknown>>;
  issues: DigikalaTransferFieldIssue[];
};

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function text(value: unknown): string {
  return String(value ?? '').trim();
}

function positive(value: unknown): boolean {
  const n = Number(value);
  return Number.isFinite(n) && n > 0;
}

function nonNegative(value: unknown): boolean {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0;
}

function sizeGuideAppliesToVariantTheme(rules: DigikalaCreationRules | null | undefined) {
  return String(rules?.variantTheme ?? '').toLowerCase() === 'sized';
}

function normalizeActiveState(value: unknown): boolean | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  if (value === false || value === 0) return false;
  if (value === true || value === 1) return true;
  const normalized = text(value).toLowerCase();
  if (['false', '0', 'inactive', 'disabled', 'off'].includes(normalized)) return false;
  if (['true', '1', 'active', 'enabled', 'on'].includes(normalized)) return true;
  return undefined;
}

function positiveInteger(value: unknown): number | undefined {
  const number = Number(value);
  return Number.isInteger(number) && number > 0 ? number : undefined;
}

function hasValidDestinationThemeValue(
  rules: DigikalaCreationRules | null | undefined,
  kind: 'colored' | 'sized',
  value: unknown,
): boolean {
  const id = positiveInteger(value);
  if (!id) return false;
  const theme = rules?.themes?.find(
    (item) => String(item.type ?? item.themeType ?? item.theme_type ?? '').toLowerCase() === kind,
  );
  const values = Array.isArray(theme?.values) ? theme.values : [];
  if (!values.length) return true;
  return values.some((item) => positiveInteger(item.id ?? item.theme_value_id) === id);
}

function themeValueLabel(value: Record<string, unknown>): string | undefined {
  const nested =
    value.themeValue && typeof value.themeValue === 'object'
      ? (value.themeValue as Record<string, unknown>)
      : value.value && typeof value.value === 'object'
        ? (value.value as Record<string, unknown>)
        : {};
  // Seller API responses often use `label` for the theme name (e.g. "سایز")
  // and put the actual selected value in `value` or `themeValue`. Prefer the
  // nested value first so the source row receives "44", not the generic
  // theme label "سایز".
  const label =
    nested.titleFa ??
    nested.title_fa ??
    nested.title ??
    nested.name ??
    nested.value ??
    (typeof value.value === 'string' || typeof value.value === 'number'
      ? value.value
      : undefined) ??
    value.titleFa ??
    value.title_fa ??
    value.title ??
    value.name ??
    value.label;
  const result = text(label);
  return result || undefined;
}

function inferThemeType(value: Record<string, unknown>, label?: string): string | undefined {
  const explicit = text(value.theme_type ?? value.themeType ?? value.type);
  if (explicit) return explicit;
  const normalized = String(label ?? '')
    .trim()
    .toLocaleLowerCase('fa-IR');
  if (normalized === 'رنگ' || normalized.includes('color')) return 'colored';
  if (normalized === 'سایز' || normalized.includes('size')) return 'sized';
  return undefined;
}

/** Convert seller API theme_values variants to a stable, ID-bearing shape. */
export function normalizeDigikalaVariantThemeValues(
  source: unknown,
): DigikalaCanonicalThemeValue[] {
  const candidates = Array.isArray(source)
    ? source
    : source &&
        typeof source === 'object' &&
        Array.isArray((source as Record<string, unknown>).values)
      ? ((source as Record<string, unknown>).values as unknown[])
      : [];
  return candidates.flatMap((candidate) => {
    if (!candidate || typeof candidate !== 'object') return [];
    const item = candidate as Record<string, unknown>;
    const theme =
      item.theme && typeof item.theme === 'object' ? (item.theme as Record<string, unknown>) : {};
    const themeValue =
      item.themeValue && typeof item.themeValue === 'object'
        ? (item.themeValue as Record<string, unknown>)
        : item.value && typeof item.value === 'object'
          ? (item.value as Record<string, unknown>)
          : {};
    const themeId = positiveInteger(item.theme_id ?? item.themeId ?? theme.id);
    const themeValueId = positiveInteger(
      item.theme_value_id ?? item.themeValueId ?? themeValue.id ?? item.id,
    );
    if (!themeId || !themeValueId) return [];
    const label = themeValueLabel(item);
    const themeType = text(item.theme_type ?? item.themeType ?? item.type)
      ? inferThemeType(item, label)
      : (inferThemeType(item, text(item.label ?? item.title ?? item.name)) ??
        inferThemeType(theme, label));
    const labelEn =
      text(item.titleEn ?? item.title_en ?? themeValue.titleEn ?? themeValue.title_en) || undefined;
    return [
      {
        theme_id: themeId,
        theme_value_id: themeValueId,
        theme_type: themeType,
        ...(label ? { label } : {}),
        ...(labelEn ? { label_en: labelEn } : {}),
      },
    ];
  });
}

function variantLabel(variant: Record<string, unknown>, kind: 'colored' | 'sized'): string {
  const direct =
    kind === 'colored'
      ? (variant.color ?? variant.color_name ?? (variant.sku_config as any)?.color)
      : (variant.size ?? variant.size_name ?? (variant.sku_config as any)?.size);
  if (text(direct)) return text(direct);
  const values = normalizeDigikalaVariantThemeValues(variant.theme_values);
  return text(values.find((item) => String(item.theme_type ?? '').toLowerCase() === kind)?.label);
}

/** Map source theme labels/IDs to the IDs accepted by a destination creation rule. */
export function mapDigikalaVariantThemeIds(
  variant: Record<string, unknown>,
  rules: DigikalaCreationRules | null | undefined,
): Record<string, unknown> {
  const mapped: Record<string, unknown> = { ...variant };
  if (!rules?.themes?.length) return mapped;
  const sourceValues = normalizeDigikalaVariantThemeValues(variant.theme_values);
  const destinationValues = new Map<'colored' | 'sized', Array<Record<string, unknown>>>();
  for (const kind of ['colored', 'sized'] as const) {
    const theme = rules.themes.find(
      (item) => String(item.type ?? item.themeType ?? item.theme_type ?? '').toLowerCase() === kind,
    );
    destinationValues.set(kind, Array.isArray(theme?.values) ? theme.values : []);
  }
  const overrides: DigikalaCanonicalThemeValue[] = [];
  for (const kind of ['colored', 'sized'] as const) {
    const values = destinationValues.get(kind) ?? [];
    if (!values.length) continue;
    const index = buildDigikalaThemeValueIndex(values);
    const source = sourceValues.find(
      (item) => String(item.theme_type ?? '').toLowerCase() === kind,
    );
    const label = variantLabel(variant, kind) || source?.label;
    const sourceId = positiveInteger(
      kind === 'colored'
        ? (variant.source_color_id ?? variant.color_id)
        : (variant.source_size_id ?? variant.size_id),
    );
    let resolvedId: number | undefined;
    if (
      (source?.theme_value_id ?? sourceId) &&
      values.some(
        (value) =>
          positiveInteger(value.id ?? value.theme_value_id) ===
          (source?.theme_value_id ?? sourceId),
      )
    ) {
      resolvedId = source?.theme_value_id ?? sourceId;
    } else if (label) {
      const resolved = resolveDigikalaThemeValueId(index, label);
      if (!resolved.ambiguous) resolvedId = resolved.id;
    }
    if (!resolvedId) continue;
    const destinationTheme = rules.themes.find(
      (item) => String(item.type ?? item.themeType ?? item.theme_type ?? '').toLowerCase() === kind,
    );
    const themeId = positiveInteger(destinationTheme?.id);
    if (kind === 'colored') mapped.color_id = resolvedId;
    else mapped.size_id = resolvedId;
    if (themeId)
      overrides.push({
        theme_id: themeId,
        theme_value_id: resolvedId,
        theme_type: kind,
        ...(label ? { label } : {}),
      });
  }
  if (overrides.length || sourceValues.length) {
    const byType = new Map(overrides.map((item) => [item.theme_type, item]));
    mapped.theme_values = [
      ...sourceValues.map((item) => byType.get(item.theme_type) ?? item),
      ...overrides.filter(
        (item) => !sourceValues.some((source) => source.theme_type === item.theme_type),
      ),
    ];
  }
  return mapped;
}

function variantKey(row: Record<string, unknown>, index: number): string {
  return (
    text(row.supplier_code ?? row.seller_code ?? row.product_variant_id) || `variant-${index + 1}`
  );
}

export function planDigikalaTransfer(input: {
  sourceSnapshot: DigikalaTransferSourceSnapshot;
  sourceSnapshotId?: string;
  targetVendorId: string;
  rules?: DigikalaCreationRules | null;
  packageDimensionsRequired?: boolean;
  overrides?: {
    product?: Record<string, unknown>;
    variants?: Record<string, Record<string, unknown>>;
    packageDimensions?: Record<string, unknown>;
  };
}): DigikalaTransferPlan {
  const snapshot = input.sourceSnapshot;
  const product = { ...record(snapshot.product), ...record(input.overrides?.product) };
  const packageDimensions = {
    ...record((snapshot.product as any).packageDimensions),
    weight:
      (snapshot.product as any).package_weight ??
      (snapshot.product as any).packageDimensions?.weight,
    width:
      (snapshot.product as any).package_width ?? (snapshot.product as any).packageDimensions?.width,
    length:
      (snapshot.product as any).package_length ??
      (snapshot.product as any).packageDimensions?.length,
    height:
      (snapshot.product as any).package_height ??
      (snapshot.product as any).packageDimensions?.height,
    ...record(input.overrides?.packageDimensions),
  };
  const issues: DigikalaTransferFieldIssue[] = [];
  if (!text(input.targetVendorId)) {
    issues.push({
      scope: 'product',
      field: 'targetVendorId',
      message: 'پنل مقصد انتخاب نشده است.',
    });
  }
  if (!text(snapshot.productId) || !/^\d+$/.test(snapshot.productId)) {
    issues.push({ scope: 'product', field: 'productId', message: 'شناسهٔ محصول مبدأ معتبر نیست.' });
  }
  const dimensionsRequired =
    input.packageDimensionsRequired === true ||
    Boolean(
      packageDimensions.weight ||
      packageDimensions.width ||
      packageDimensions.length ||
      packageDimensions.height,
    );
  if (dimensionsRequired) {
    for (const error of validateDigikalaPackageDimensions(packageDimensions, true)) {
      issues.push({
        scope: 'product',
        field: error.split(' ')[0] ?? 'package_dimensions',
        message: error,
      });
    }
  }
  if (!snapshot.variants.length) {
    issues.push({
      scope: 'product',
      field: 'variants',
      message: 'هیچ واریانتی از مبدأ خوانده نشد.',
    });
  }
  const seenCodes = new Set<string>();
  const variants = snapshot.variants.map((source, index) => {
    const raw = record(source);
    const key = variantKey(raw, index);
    const overrideCandidates = [
      key,
      text(raw.product_variant_id ?? raw.id),
      text(raw.supplier_code ?? raw.seller_code ?? raw.site_supplier_code),
    ].filter(Boolean);
    const override = overrideCandidates.reduce<Record<string, unknown>>(
      (current, candidate) =>
        Object.keys(current).length ? current : record(input.overrides?.variants?.[candidate]),
      {},
    );
    const sourceActive = raw.active ?? raw.is_active ?? raw.variant_active;
    const row: Record<string, unknown> = {
      ...raw,
      ...override,
      product_variant_id: override.product_variant_id ?? raw.product_variant_id ?? raw.id,
      supplier_code: pickDigikalaSellerCode({
        ...raw,
        ...override,
      }),
      price:
        override.price ??
        raw.price ??
        (raw.price_sale != null
          ? Math.round(Number(raw.price_sale) / 10)
          : raw.cash_selling_price != null
            ? Math.round(Number(raw.cash_selling_price) / 10)
            : undefined),
      stock: override.stock ?? raw.stock ?? raw.marketplace_seller_stock ?? raw.warehouse_stock,
      active: override.active ?? normalizeActiveState(sourceActive),
    };
    Object.assign(row, mapDigikalaVariantThemeIds(row, input.rules));
    const themeFor = (kind: 'colored' | 'sized') =>
      input.rules?.themes?.find(
        (theme) => String(theme.type ?? theme.themeType ?? '').toLowerCase() === kind,
      );
    const resolveThemeId = (kind: 'colored' | 'sized', label: unknown) => {
      const theme = themeFor(kind);
      const values = Array.isArray(theme?.values) ? theme.values : [];
      if (!values.length || !text(label)) return undefined;
      const resolved = resolveDigikalaThemeValueId(buildDigikalaThemeValueIndex(values), label);
      return resolved.ambiguous ? undefined : resolved.id;
    };
    if (!positive(row.color_id) && input.rules?.variantTheme === 'colored') {
      const resolvedColorId = resolveThemeId('colored', row.color);
      if (resolvedColorId) row.color_id = resolvedColorId;
    }
    if (!positive(row.size_id) && input.rules?.variantTheme === 'sized') {
      const resolvedSizeId = resolveThemeId('sized', row.size);
      if (resolvedSizeId) row.size_id = resolvedSizeId;
    }
    const finalKey = variantKey(row, index);
    const add = (field: string, message: string) =>
      issues.push({ scope: 'variant', variantKey: finalKey, field, message });
    if (!positive(row.product_variant_id)) add('product_variant_id', 'شناسهٔ واریانت معتبر نیست.');
    const supplierCode = text(row.supplier_code);
    if (!supplierCode) add('supplier_code', 'کد فروشنده از مبدأ خوانده نشد و باید وارد شود.');
    else if (seenCodes.has(supplierCode)) add('supplier_code', 'کد فروشنده تکراری است.');
    else seenCodes.add(supplierCode);
    if (!positive(row.price)) add('price', 'قیمت معتبر و بزرگ‌تر از صفر نیست.');
    if (!nonNegative(row.stock)) add('stock', 'موجودی معتبر و صفر یا بیشتر نیست.');
    if (
      input.rules?.variantTheme === 'colored' &&
      !hasValidDestinationThemeValue(input.rules, 'colored', row.color_id)
    ) {
      add('color', 'شناسهٔ رنگ مقصد دریافت نشد.');
    }
    if (
      input.rules?.variantTheme === 'sized' &&
      !hasValidDestinationThemeValue(input.rules, 'sized', row.size_id)
    ) {
      add('size', 'شناسهٔ سایز مقصد دریافت نشد.');
    }
    if (
      sizeGuideAppliesToVariantTheme(input.rules) &&
      input.rules?.sizeGuide.required &&
      missingRequiredDigikalaSizeGuideFields(input.rules.sizeGuide.fields, row.size_guide).length >
        0
    ) {
      add('size_guide', 'راهنمای سایز اجباری مقصد کامل نیست.');
    }
    return row;
  });
  return {
    state: issues.some((issue) => issue.scope === 'product' && issue.field === 'targetVendorId')
      ? 'blocked'
      : issues.length
        ? 'needs_input'
        : 'ready',
    sourceSnapshotId: input.sourceSnapshotId,
    sourceFingerprint: snapshot.fingerprint,
    product: { ...product, packageDimensions },
    variants,
    issues,
  };
}
