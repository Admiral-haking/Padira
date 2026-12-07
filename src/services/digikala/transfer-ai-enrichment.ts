import { chatCompletionWithRetry } from '@/utils/ai-proxy';

export type DigikalaAiFallbackField = 'size_guide' | 'package_dimensions' | 'shipping';

export type DigikalaAiEnrichment = {
  field: string;
  variantKey?: string;
  value: unknown;
  unit?: string;
  source: 'deepseek_inferred' | 'standard_size_inferred';
  confidence: number;
  rationale: string;
};

export type DigikalaAiEnrichmentIssue = {
  field: string;
  variantKey?: string;
  code:
    | 'field_not_allowed'
    | 'confidence_too_low'
    | 'size_guide_invalid'
    | 'package_dimensions_invalid'
    | 'shipping_invalid';
  message: string;
};

export function digikalaEnrichmentResponseStatus(issues: unknown[]): 200 | 422 {
  return issues.length > 0 ? 422 : 200;
}

type SnapshotLike = {
  product?: Record<string, unknown>;
  variants?: Array<Record<string, unknown>>;
};

export function buildDigikalaAiEnrichmentContext(snapshot: SnapshotLike) {
  const product = snapshot.product ?? {};
  return {
    product: {
      title: product.title,
      brand: product.brand_title ?? product.brand,
      category: product.main_category_title ?? product.category,
      attributes: product.attributes,
      packageDimensions: product.packageDimensions,
    },
    variants: (snapshot.variants ?? []).map((row) => ({
      variantKey: row.product_variant_id ?? row.id ?? row.supplier_code,
      title: row.title ?? row.name ?? row.variant_title,
      supplier_code: row.supplier_code ?? row.seller_code,
      color: row.color ?? row.color_name,
      size: row.size ?? row.size_name,
      theme_values: row.theme_values,
      size_guide: row.size_guide ?? row.sizeGuide ?? row.sizes,
      shipping_type: row.shipping_type,
      lead_time: row.lead_time,
      order_limit: row.maximum_per_order ?? row.order_limit,
    })),
  };
}

const ALLOWED_FIELDS = new Set<DigikalaAiFallbackField>([
  'size_guide',
  'package_dimensions',
  'shipping',
]);

function record(value: unknown): Record<string, any> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, any>)
    : {};
}

function themeValueText(value: unknown): string {
  if (typeof value === 'string' || typeof value === 'number') return String(value).trim();
  if (!value || typeof value !== 'object' || Array.isArray(value)) return '';
  const item = value as Record<string, unknown>;
  return String(
    item.titleFa ?? item.title ?? item.titleEn ?? item.name ?? item.value ?? item.label ?? '',
  ).trim();
}

function variantSizeText(row: Record<string, unknown>): string {
  const config = record(row.sku_config);
  const direct = [row.size, row.size_name, config.size, config.size_name]
    .map(themeValueText)
    .find(Boolean);
  if (direct) return direct;
  const themes = row.theme_values ?? config.themes;
  if (Array.isArray(themes)) {
    const sized = themes.find((item) => {
      const theme = record(item);
      return /size|sized|سایز|اندازه/i.test(
        `${theme.theme_type ?? ''} ${theme.type ?? ''} ${theme.title ?? ''} ${theme.titleFa ?? ''}`,
      );
    });
    const theme = record(sized);
    return themeValueText(theme.value) || themeValueText(sized);
  }
  return '';
}

function positive(value: unknown): boolean {
  return Number.isFinite(Number(value)) && Number(value) > 0;
}

function clampConfidence(value: unknown): number {
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(0, Math.min(1, number)) : 0;
}

function normalizeNumber(value: unknown): number | undefined {
  if (value == null || value === '') return undefined;
  const normalized = String(value)
    .normalize('NFKC')
    .replace(/[۰-۹]/g, (digit) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)))
    .replace(/٫/g, '.')
    .replace(/,/g, '.')
    .trim();
  const number = Number(normalized);
  return Number.isFinite(number) ? number : undefined;
}

const STANDARD_FOOT_LENGTH_CM: Record<number, number> = {
  35: 22,
  36: 22.5,
  37: 23.3,
  38: 24.1,
  39: 24.6,
  40: 25.4,
  41: 26,
  42: 26.5,
  43: 27.1,
  44: 27.9,
  45: 28.8,
  46: 29.2,
  47: 30.1,
  48: 30.9,
};

export function inferDigikalaStandardSizeGuide(input: {
  variantKey: string;
  title?: unknown;
  size?: unknown;
  category?: unknown;
  fieldId: string;
  fieldTitle?: unknown;
}): DigikalaAiEnrichment | null {
  const fieldId = String(input.fieldId ?? '').trim();
  const guideLabel = `${fieldId} ${String(input.fieldTitle ?? '')}`;
  const isFootLengthField = /(کف\s*پا|foot\s*length|foot_length)/i.test(guideLabel);
  // Seller listings sometimes omit the product/category title from each row.
  // A destination field explicitly named "foot length" plus an EU footwear
  // size is sufficient evidence for the bounded standard table; do not use
  // this relaxation for arbitrary numeric size-guide fields.
  if (!isFootLengthField) return null;
  const sizeText = String(input.size ?? input.title ?? '')
    .normalize('NFKC')
    .replace(/[۰-۹]/g, (digit) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)));
  const match = sizeText.match(/(?:سایز|size)?\s*(3[5-9]|4[0-8])(?![\d.])/i);
  const size = match ? Number(match[1]) : undefined;
  const value = size === undefined ? undefined : STANDARD_FOOT_LENGTH_CM[size];
  if (!input.variantKey || value === undefined) return null;
  return {
    field: 'size_guide',
    variantKey: input.variantKey,
    value: { [fieldId]: value },
    unit: 'cm',
    source: 'standard_size_inferred',
    confidence: 0.82,
    rationale: 'برآورد کنترل‌شده بر اساس جدول استاندارد طول کف پا و سایز اروپایی واریانت',
  };
}

function hasRequiredGuide(row: Record<string, unknown>, fieldIds: string[]): boolean {
  const raw = row.size_guide ?? row.sizeGuide ?? row.sizes;
  const values = Array.isArray(raw)
    ? Object.fromEntries(
        raw
          .filter((item) => item && typeof item === 'object')
          .map((item: any) => [String(item.id ?? item.field_id ?? ''), Number(item.value)]),
      )
    : raw && typeof raw === 'object'
      ? (raw as Record<string, unknown>)
      : {};
  return fieldIds.every((id) => Number(values[id]) > 0);
}

export function buildDigikalaStandardSizeGuideFields(
  snapshot: SnapshotLike,
  rules: {
    variantTheme?: string;
    sizeGuide?: { fields?: Array<{ id?: unknown; title?: unknown }> };
  },
): DigikalaAiEnrichment[] {
  if (rules.variantTheme && rules.variantTheme.toLowerCase() !== 'sized') return [];
  const fields = rules.sizeGuide?.fields ?? [];
  const ids = fields.map((field) => String(field.id ?? '').trim()).filter(Boolean);
  const guideField =
    fields.length === 1
      ? fields[0]
      : fields.find((field) =>
          /(کف\s*پا|طول|foot|length)/i.test(`${field.id ?? ''} ${field.title ?? ''}`),
        );
  if (!guideField || !ids.length) return [];
  return (snapshot.variants ?? []).flatMap((row) => {
    if (hasRequiredGuide(row, ids)) return [];
    const inferred = inferDigikalaStandardSizeGuide({
      variantKey: String(row.product_variant_id ?? row.id ?? row.supplier_code ?? ''),
      title: row.title ?? row.name ?? row.variant_title,
      size: variantSizeText(row) || row.title || row.name || row.variant_title,
      category: snapshot.product?.main_category_title ?? snapshot.product?.category,
      fieldId: String(guideField.id ?? ''),
      fieldTitle: guideField.title,
    });
    return inferred ? [inferred] : [];
  });
}

function normalizeSizeGuide(value: unknown): Record<string, number> {
  const source = Array.isArray(value)
    ? Object.fromEntries(
        value
          .filter((item) => item && typeof item === 'object')
          .map((item: any) => [String(item.id ?? item.field_id ?? item.name ?? ''), item.value]),
      )
    : record(value);
  return Object.fromEntries(
    Object.entries(source)
      .map(([key, raw]) => [key.trim(), normalizeNumber(raw)] as const)
      .filter(([key, number]) => Boolean(key) && number !== undefined),
  ) as Record<string, number>;
}

function normalizePackageDimensions(value: unknown): Record<string, number> {
  const source = record(value);
  return Object.fromEntries(
    ['weight', 'width', 'length', 'height']
      .map((key) => [key, normalizeNumber(source[key])] as const)
      .filter(([, number]) => number !== undefined),
  ) as Record<string, number>;
}

export function parseDigikalaAiEnrichment(input: unknown): DigikalaAiEnrichment[] {
  const fields = Array.isArray(record(input).fields) ? record(input).fields : [];
  return fields
    .filter((item: unknown) => item && typeof item === 'object')
    .map((item: any) => ({
      field: String(item.field ?? '').trim(),
      ...(String(item.variantKey ?? '').trim()
        ? { variantKey: String(item.variantKey).trim() }
        : {}),
      value: item.value,
      ...(String(item.unit ?? '').trim() ? { unit: String(item.unit).trim() } : {}),
      source: 'deepseek_inferred' as const,
      confidence: clampConfidence(item.confidence),
      rationale: String(item.rationale ?? '').slice(0, 500),
    }))
    .filter(
      (item: DigikalaAiEnrichment) => item.field && item.value !== undefined && item.value !== null,
    );
}

/**
 * Some providers return a scalar when the destination exposes exactly one
 * required guide field. Normalize that response to the destination contract;
 * never invent an id when there is more than one possible field.
 */
export function normalizeDigikalaSizeGuideFields(
  fields: DigikalaAiEnrichment[],
  rules: { sizeGuide?: { fields?: Array<{ id?: unknown }> } },
): DigikalaAiEnrichment[] {
  const guideFields = (rules.sizeGuide?.fields ?? [])
    .map((field) => String(field.id ?? '').trim())
    .filter(Boolean);
  if (guideFields.length !== 1) return fields;
  const [fieldId] = guideFields;
  return fields.map((item) => {
    if (item.field !== 'size_guide') return item;
    const value = record(item.value);
    const hasDestinationId = Object.prototype.hasOwnProperty.call(value, fieldId);
    if (hasDestinationId) return item;
    if (typeof item.value === 'number' || typeof item.value === 'string') {
      return { ...item, value: { [fieldId]: item.value } };
    }
    const entries = Object.entries(value);
    if (entries.length === 1) return { ...item, value: { [fieldId]: entries[0][1] } };
    return item;
  });
}

export function validateDigikalaAiEnrichment(
  fields: DigikalaAiEnrichment[],
  rules: {
    sizeGuide?: Record<string, { min?: number; max?: number }>;
    shippingTypes?: string[];
    leadTimeMax?: number;
  } = {},
): DigikalaAiEnrichmentIssue[] {
  const issues: DigikalaAiEnrichmentIssue[] = [];
  for (const item of fields) {
    if (!ALLOWED_FIELDS.has(item.field as DigikalaAiFallbackField)) {
      issues.push({
        field: item.field,
        variantKey: item.variantKey,
        code: 'field_not_allowed',
        message: 'هوش مصنوعی اجازهٔ ساخت شناسه، قیمت یا موجودی را ندارد.',
      });
      continue;
    }
    if (item.confidence < 0.8) {
      issues.push({
        field: item.field,
        variantKey: item.variantKey,
        code: 'confidence_too_low',
        message: 'اعتماد به مقدار تکمیل‌شده برای ارسال کافی نیست.',
      });
      continue;
    }
    if (item.field === 'size_guide') {
      const values = normalizeSizeGuide(item.value);
      const entries = Object.entries(values);
      const valid =
        Boolean(item.variantKey) &&
        entries.length > 0 &&
        entries.every(([id, value]) => {
          const rule = rules.sizeGuide?.[id];
          return (
            positive(value) &&
            (!rule?.min || value >= rule.min) &&
            (!rule?.max || value <= rule.max)
          );
        });
      if (!valid) {
        issues.push({
          field: item.field,
          variantKey: item.variantKey,
          code: 'size_guide_invalid',
          message: 'مقدار راهنمای سایز AI معتبر یا منطبق با قوانین مقصد نیست.',
        });
      }
    }
    if (item.field === 'package_dimensions') {
      const values = normalizePackageDimensions(item.value);
      if (!['weight', 'width', 'length', 'height'].every((key) => positive(values[key]))) {
        issues.push({
          field: item.field,
          code: 'package_dimensions_invalid',
          message: 'ابعاد بسته‌بندی AI کامل و مثبت نیست.',
        });
      }
    }
    if (item.field === 'shipping') {
      const value = record(item.value);
      const type = String(value.shipping_type ?? value.type ?? '').trim();
      const leadTime = normalizeNumber(value.lead_time ?? value.leadTime);
      const validType = !rules.shippingTypes?.length || rules.shippingTypes.includes(type);
      const validLeadTime =
        leadTime !== undefined &&
        leadTime > 0 &&
        (!rules.leadTimeMax || leadTime <= rules.leadTimeMax);
      if (!validType || !validLeadTime) {
        issues.push({
          field: item.field,
          variantKey: item.variantKey,
          code: 'shipping_invalid',
          message: 'اطلاعات ارسال AI با قوانین مقصد منطبق نیست.',
        });
      }
    }
  }
  return issues;
}

export function mergeDigikalaSourceEnrichment(
  source: {
    packageDimensions?: Record<string, unknown>;
    variants?: Record<string, Record<string, unknown>>;
  },
  fields: DigikalaAiEnrichment[],
) {
  const packageDimensions = { ...(source.packageDimensions ?? {}) } as Record<string, unknown>;
  const variants = { ...(source.variants ?? {}) } as Record<string, Record<string, unknown>>;
  const provenance: DigikalaAiEnrichment[] = [];
  for (const item of fields) {
    if (item.field === 'package_dimensions') {
      for (const [key, value] of Object.entries(normalizePackageDimensions(item.value))) {
        if (!positive(packageDimensions[key])) packageDimensions[key] = value;
      }
      provenance.push(item);
    } else if (item.field === 'size_guide' && item.variantKey) {
      const targetKey = resolveEnrichmentVariantKey(variants, item.variantKey) ?? item.variantKey;
      const current = { ...(variants[targetKey] ?? {}) };
      const sourceValues = normalizeSizeGuide(current.size_guide);
      const inferredValues = normalizeSizeGuide(item.value);
      const mergedValues = { ...inferredValues, ...sourceValues };
      if (Object.keys(mergedValues).length > Object.keys(sourceValues).length) {
        current.size_guide = Object.entries(mergedValues).map(([id, value]) => ({ id, value }));
        variants[targetKey] = current;
        provenance.push(item);
      }
    } else if (item.field === 'shipping') {
      if (item.variantKey) {
        const targetKey = resolveEnrichmentVariantKey(variants, item.variantKey) ?? item.variantKey;
        const current = { ...(variants[targetKey] ?? {}) };
        const value = record(item.value);
        if (!current.shipping_type && (value.shipping_type ?? value.type))
          current.shipping_type = value.shipping_type ?? value.type;
        if (!current.lead_time && (value.lead_time ?? value.leadTime))
          current.lead_time = normalizeNumber(value.lead_time ?? value.leadTime);
        if (!current.order_limit && (value.order_limit ?? value.orderLimit))
          current.order_limit = normalizeNumber(value.order_limit ?? value.orderLimit);
        variants[targetKey] = current;
      }
      provenance.push(item);
    }
  }
  return { packageDimensions, variants, provenance };
}

function variantKey(row: Record<string, unknown>): string {
  return String(
    row.product_variant_id ?? row.id ?? row.variant_id ?? row.supplier_code ?? '',
  ).trim();
}

function resolveEnrichmentVariantKey(
  variants: Record<string, Record<string, unknown>>,
  requestedKey: string,
): string | undefined {
  const normalized = String(requestedKey).trim();
  if (!normalized) return undefined;
  if (variants[normalized]) return normalized;
  for (const [key, variant] of Object.entries(variants)) {
    const aliases = [
      key,
      variant.product_variant_id,
      variant.id,
      variant.variant_id,
      variant.supplier_code,
      variant.seller_code,
      variant.site_supplier_code,
    ].map((value) => String(value ?? '').trim());
    if (aliases.includes(normalized)) return key;
  }
  return undefined;
}

/** Merge AI fallback values into a snapshot without replacing source values. */
export function mergeDigikalaSnapshotWithEnrichment(
  snapshot: SnapshotLike,
  fields: DigikalaAiEnrichment[],
) {
  const byVariant = Object.fromEntries(
    (snapshot.variants ?? []).map((row) => [variantKey(row), row]),
  );
  const merged = mergeDigikalaSourceEnrichment(
    {
      packageDimensions: snapshot.product?.packageDimensions as Record<string, unknown> | undefined,
      variants: byVariant,
    },
    fields,
  );
  const variants = (snapshot.variants ?? []).map((row) => {
    const enriched = merged.variants[variantKey(row)];
    if (!enriched) return row;
    return {
      ...row,
      ...enriched,
      ...(enriched.size_guide ? { size_guide: enriched.size_guide } : {}),
    };
  });
  const product = { ...(snapshot.product ?? {}) };
  if (Object.keys(merged.packageDimensions).length) {
    product.packageDimensions = merged.packageDimensions;
    for (const key of ['weight', 'width', 'length', 'height']) {
      const value = merged.packageDimensions[key];
      if (!product[`package_${key}`] && value !== undefined) product[`package_${key}`] = value;
    }
  }
  return { product, variants, provenance: merged.provenance };
}

export function missingDigikalaAiFields(input: {
  snapshot: SnapshotLike;
  rules: {
    variantTheme?: string;
    sizeGuide?: {
      required?: boolean;
      fields?: Array<{ id?: unknown; title?: unknown; min?: number; max?: number }>;
    };
    shippingTypes?: string[];
    leadTimeMax?: number;
  };
}): Array<'size_guide' | 'package_dimensions' | 'shipping'> {
  const missing = new Set<'size_guide' | 'package_dimensions' | 'shipping'>();
  const product = input.snapshot.product ?? {};
  const dimensions = product.packageDimensions as Record<string, unknown> | undefined;
  if (
    !dimensions ||
    !['weight', 'width', 'length', 'height'].every((key) => positive(dimensions[key]))
  )
    missing.add('package_dimensions');
  const sizeGuideFields = input.rules.sizeGuide?.fields ?? [];
  const validSizeGuideIds = sizeGuideFields
    .map((field) => String(field.id ?? '').trim())
    .filter(Boolean);
  const hasCompleteSizeGuide = (row: Record<string, unknown>) => {
    if (!validSizeGuideIds.length) return true;
    const values = normalizeSizeGuide(row.size_guide ?? row.sizeGuide ?? row.sizes);
    return validSizeGuideIds.every((id) => positive(values[id]));
  };
  const sizeGuideApplies =
    !input.rules.variantTheme || input.rules.variantTheme.toLowerCase() === 'sized';
  if (
    sizeGuideApplies &&
    validSizeGuideIds.length > 0 &&
    (input.snapshot.variants ?? []).some((row) => !hasCompleteSizeGuide(row))
  )
    missing.add('size_guide');
  if (
    (input.rules.shippingTypes?.length || input.rules.leadTimeMax) &&
    (input.snapshot.variants ?? []).some((row) => !row.shipping_type || !positive(row.lead_time))
  )
    missing.add('shipping');
  return [...missing];
}

export async function enrichDigikalaSnapshotWithAi(input: {
  snapshot: SnapshotLike;
  rules: {
    variantTheme?: string;
    sizeGuide?: {
      required?: boolean;
      fields?: Array<{ id?: unknown; title?: unknown; min?: number; max?: number }>;
    };
    shippingTypes?: string[];
    leadTimeMax?: number;
  };
  cacheKey: string;
}) {
  const missing = missingDigikalaAiFields(input);
  if (!missing.length)
    return {
      ...mergeDigikalaSnapshotWithEnrichment(input.snapshot, []),
      fields: [],
      issues: [],
      missing,
      aiUsed: false,
    };
  let providerError: string | undefined;
  const fields = await requestDigikalaAiEnrichment({
    context: buildDigikalaAiEnrichmentContext(input.snapshot),
    rules: input.rules,
    cacheKey: input.cacheKey,
  }).catch((error: unknown) => {
    providerError = error instanceof Error ? error.message : 'AI unavailable';
    return [] as DigikalaAiEnrichment[];
  });
  const standardFields = buildDigikalaStandardSizeGuideFields(input.snapshot, input.rules);
  const allFields = normalizeDigikalaSizeGuideFields([...fields, ...standardFields], input.rules);
  const validationRules = {
    sizeGuide: Object.fromEntries(
      (input.rules.sizeGuide?.fields ?? []).map((field) => [
        String(field.id ?? ''),
        { min: field.min, max: field.max },
      ]),
    ),
    shippingTypes: input.rules.shippingTypes,
    leadTimeMax: input.rules.leadTimeMax,
  };
  const validFields = allFields.filter(
    (field) => validateDigikalaAiEnrichment([field], validationRules).length === 0,
  );
  const allIssues = validateDigikalaAiEnrichment(allFields, validationRules);
  const standardKeys = new Set(
    validFields.map((field) => `${field.field}:${field.variantKey ?? ''}`),
  );
  const issues = allIssues.filter(
    (issue) => !standardKeys.has(`${issue.field}:${issue.variantKey ?? ''}`),
  );
  const merged = mergeDigikalaSnapshotWithEnrichment(input.snapshot, validFields);
  const remaining = missingDigikalaAiFields({ snapshot: merged, rules: input.rules });
  const unresolvedIssues: DigikalaAiEnrichmentIssue[] = remaining
    .filter((field) => !issues.some((issue) => issue.field === field))
    .map((field) => ({
      field,
      code:
        field === 'size_guide'
          ? 'size_guide_invalid'
          : field === 'package_dimensions'
            ? 'package_dimensions_invalid'
            : 'shipping_invalid',
      message: providerError
        ? `تکمیل خودکار ${field} انجام نشد؛ ${providerError}`
        : `مقدار معتبر ${field} برای همهٔ موارد دریافت نشد.`,
    }));
  const finalIssues = [...issues, ...unresolvedIssues];
  return {
    ...merged,
    fields: validFields,
    issues: finalIssues,
    missing: remaining,
    providerError,
    aiUsed: true,
  };
}

export async function requestDigikalaAiEnrichment(input: {
  context: Record<string, unknown>;
  rules: Record<string, unknown>;
  cacheKey: string;
}): Promise<DigikalaAiEnrichment[]> {
  const system = `فقط JSON معتبر برگردان با ساختار {"fields":[...]}. برای فیلدهای ناقص انتقال دیجی‌کالا پیشنهاد بده.
فقط fieldهای size_guide، package_dimensions و shipping مجاز هستند.
هرگز color_id، size_id، theme_id، supplier_code، price، stock یا reservation تولید نکن.
اگر مقدار واقعی قابل استنتاج نیست، آن field را برنگردان. هر مقدار باید confidence بین صفر و یک و rationale داشته باشد.
راهنمای سایز برای هر variantKey جداست و نباید بین واریانت‌ها کپی شود.
عنوان، دسته‌بندی، ویژگی‌ها و theme هر واریانت را بررسی کن و برای هر فیلد required در rules.sizeGuide.fields، نام دقیق فیلد مقصد و مقدار مناسب همان دسته را برگردان؛ مانند طول کف پا برای کفش، طول/دور کمربند برای کمربند و دور سینه/کمر/قد برای پوشاک. اگر مقدار عددی از عنوان، ویژگی یا تبدیل استاندارد قابل‌دفاع به‌دست نمی‌آید، آن واریانت را حدس نزن. مقدار size_guide فقط برای همان variantKey و با شناسهٔ دقیق فیلد مقصد برگردانده شود. اگر مقصد فقط یک فیلد دارد، value می‌تواند عدد مستقیم یا شیء تک‌کلیدی باشد؛ سرور آن را به شناسهٔ مقصد نرمال می‌کند.`;
  const response = await chatCompletionWithRetry(
    {
      model: 'deepseek-flash',
      temperature: 0.1,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: system },
        {
          role: 'user',
          content: JSON.stringify({ context: input.context, destinationRules: input.rules }),
        },
      ],
    },
    {
      provider: 'deepseek',
      cacheTask: 'digikala-transfer-enrichment',
      cacheKey: input.cacheKey,
      cacheTtlSeconds: 900,
      maxTokens: 2500,
      reasoning: false,
    },
  );
  const content = response?.data?.choices?.[0]?.message?.content;
  return parseDigikalaAiEnrichment(typeof content === 'string' ? JSON.parse(content) : content);
}
