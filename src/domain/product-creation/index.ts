import { normalizeMarketplaceSupplierCode } from './capabilities';

export type ProductCreationPlatform = 'digikala' | 'basalaam' | 'snapp' | 'tapin' | 'other';
export type ProductCreationCategoryTheme = 'no_color_no_size' | 'colored' | 'sized';
export type ProductCreationSource = 'local' | 'digikala' | 'json' | 'manual' | 'ai';

export type ProductCreationOperationStatus =
  | 'verified'
  | 'partial'
  | 'pending_reconciliation'
  | 'timeout_unknown'
  | 'failed'
  | 'blocked';

export type ProductCreationVariantStatus =
  | 'not_started'
  | 'preflight_failed'
  | 'submission_started'
  | 'accepted_unverified'
  | 'verified'
  | 'already_exists_verified'
  | 'readback_mismatch'
  | 'pending_reconciliation'
  | 'timeout_unknown'
  | 'validation_failed'
  | 'auth_failed'
  | 'rate_limited'
  | 'failed'
  | 'ambiguous'
  | 'skipped';

export type ProductCreationDestination = {
  platform: ProductCreationPlatform;
  vendorId: string;
  categoryId: string;
  productTypeId?: string;
};

export type ProductCreationVariant = {
  supplierCode: string;
  price: number;
  stock: number;
  active?: boolean;
  colorId?: string;
  colorLabel?: string;
  sizeId?: string;
  sizeLabel?: string;
  attributes?: Record<string, string>;
  imageUrls?: string[];
  warrantyId?: string;
  sizeGuide?: Array<{ id: string; value: number }>;
  themeValues?: Array<{ theme_id: number; theme_value_id: number }>;
  orderLimit?: number;
  shippingType?: string;
  leadTime?: number;
};

export type ProductCreationDraft = {
  source?: ProductCreationSource;
  sourceProductId?: string;
  sourceExternalId?: string;
  name: string;
  model?: string;
  vendorId: string;
  categoryId: string;
  productTypeId?: string;
  brandId?: string;
  description?: string;
  advantages?: string[];
  disadvantages?: string[];
  attributes?: Array<Record<string, unknown>>;
  photosDetail?: Record<string, unknown>;
  saleType?: string;
  identityType?: string;
  isIranian?: boolean;
  fake?: boolean;
  packageDimensions?: { width?: number; height?: number; length?: number; weight?: number };
  packageWidth?: number;
  packageHeight?: number;
  packageLength?: number;
  packageWeight?: number;
  primaryPrice?: number;
  price?: number;
  stock?: number;
  destinations?: ProductCreationDestination[];
  variants: ProductCreationVariant[];
  imageUrls: string[];
};

export type ProductCreationIssue = {
  code: string;
  path: string;
  message: string;
};

export type ProductCreationFailure = {
  category: 'validation' | 'auth' | 'rate_limit' | 'upstream' | 'network' | 'readback' | 'unknown';
  retryable: boolean;
  message: string;
};

export * from './capabilities';
export * from './adapter-contract';

const PERSIAN_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';

export function toAsciiDigits(value: unknown): string {
  return String(value ?? '')
    .replace(/[۰-۹]/g, (digit) => String(PERSIAN_DIGITS.indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String(ARABIC_DIGITS.indexOf(digit)));
}

function text(value: unknown): string {
  return toAsciiDigits(value).trim();
}

function integer(value: unknown, fallback = 0): number {
  const parsed = Number(toAsciiDigits(value).replace(/[٬,،\s]/g, ''));
  return Number.isFinite(parsed) ? Math.floor(parsed) : fallback;
}

function normalizeUrlList(value: unknown): string[] {
  const values = Array.isArray(value) ? value : String(value ?? '').split(/[\n,]/);
  return [...new Set(values.map(text).filter((item) => /^https?:\/\//i.test(item)))];
}

function optionalInteger(value: unknown): number | undefined {
  const parsed = integer(value, Number.NaN);
  return Number.isFinite(parsed) ? parsed : undefined;
}
function optionalNumber(value: unknown): number | undefined {
  const parsed = Number(toAsciiDigits(value).replace(/[٬,،\s]/g, ''));
  return Number.isFinite(parsed) ? parsed : undefined;
}

function normalizeLineList(value: unknown): string[] | undefined {
  const values = Array.isArray(value) ? value : String(value ?? '').split(/[\n,]/);
  const normalized = [...new Set(values.map(text).filter(Boolean))];
  return normalized.length ? normalized : undefined;
}

function normalizeAttributeList(value: unknown): Array<Record<string, unknown>> | undefined {
  if (!Array.isArray(value)) return undefined;
  const normalized = value.flatMap((item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return [];
    const row = item as Record<string, unknown>;
    const id = text(row.id ?? row.key);
    if (!id) return [];
    return [
      {
        ...row,
        id,
        value: row.value === undefined ? '' : text(row.value),
        ...(row.label !== undefined ? { label: text(row.label) } : {}),
      },
    ];
  });
  return normalized.length ? normalized : undefined;
}

function normalizeDestinationList(value: unknown): ProductCreationDestination[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const allowedPlatforms = new Set<ProductCreationPlatform>([
    'digikala',
    'basalaam',
    'snapp',
    'tapin',
    'other',
  ]);
  const seen = new Set<string>();
  const normalized = value.flatMap((item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return [];
    const row = item as Record<string, unknown>;
    const platform = text(row.platform) as ProductCreationPlatform;
    const vendorId = text(row.vendorId ?? row.vendor_id);
    const categoryId = text(row.categoryId ?? row.category_id);
    if (!allowedPlatforms.has(platform) || !vendorId || !categoryId) return [];
    const key = `${platform}:${vendorId}:${categoryId}`;
    if (seen.has(key)) return [];
    seen.add(key);
    const productTypeId = text(row.productTypeId ?? row.product_type_id);
    return [
      {
        platform,
        vendorId,
        categoryId,
        ...(productTypeId ? { productTypeId } : {}),
      },
    ];
  });
  return normalized.length ? normalized : undefined;
}

function normalizeSizeGuide(value: unknown): Array<{ id: string; value: number }> | undefined {
  if (!Array.isArray(value)) return undefined;
  const normalized = value.flatMap((item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return [];
    const row = item as Record<string, unknown>;
    const id = text(row.id ?? row.key);
    const numericValue = optionalNumber(row.value);
    return id && numericValue !== undefined ? [{ id, value: numericValue }] : [];
  });
  return normalized.length ? normalized : undefined;
}

function normalizeThemeValues(
  value: unknown,
): Array<{ theme_id: number; theme_value_id: number }> | undefined {
  if (!Array.isArray(value)) return undefined;
  const normalized = value.flatMap((item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return [];
    const row = item as Record<string, unknown>;
    const themeId = optionalInteger(row.theme_id ?? row.themeId);
    const valueId = optionalInteger(row.theme_value_id ?? row.themeValueId);
    return themeId && valueId ? [{ theme_id: themeId, theme_value_id: valueId }] : [];
  });
  return normalized.length ? normalized : undefined;
}

export function normalizeProductCreationDraft(
  input: Record<string, unknown>,
): ProductCreationDraft {
  const rawVariants = Array.isArray(input.variants) ? input.variants : [];
  const rawDimensions =
    input.packageDimensions && typeof input.packageDimensions === 'object'
      ? (input.packageDimensions as Record<string, unknown>)
      : undefined;
  const packageDimensions = {
    width: optionalInteger(rawDimensions?.width ?? input.packageWidth),
    height: optionalInteger(rawDimensions?.height ?? input.packageHeight),
    length: optionalInteger(rawDimensions?.length ?? input.packageLength),
    weight: optionalInteger(rawDimensions?.weight ?? input.packageWeight),
  };
  return {
    source: input.source as ProductCreationSource | undefined,
    sourceProductId: text(input.sourceProductId) || undefined,
    sourceExternalId: text(input.sourceExternalId) || undefined,
    name: text(input.name),
    model: text(input.model) || undefined,
    vendorId: text(input.vendorId),
    categoryId: text(input.categoryId),
    productTypeId: text(input.productTypeId) || undefined,
    brandId: text(input.brandId) || undefined,
    description: text(input.description) || undefined,
    advantages: normalizeLineList(input.advantages),
    disadvantages: normalizeLineList(input.disadvantages),
    attributes: normalizeAttributeList(input.attributes),
    photosDetail:
      input.photosDetail &&
      typeof input.photosDetail === 'object' &&
      !Array.isArray(input.photosDetail)
        ? (input.photosDetail as Record<string, unknown>)
        : undefined,
    saleType: text(input.saleType) || undefined,
    identityType: text(input.identityType) || undefined,
    isIranian: input.isIranian === true,
    fake: input.fake === true,
    packageDimensions: Object.values(packageDimensions).some((value) => value !== undefined)
      ? packageDimensions
      : undefined,
    packageWidth: packageDimensions.width,
    packageHeight: packageDimensions.height,
    packageLength: packageDimensions.length,
    packageWeight: packageDimensions.weight,
    primaryPrice: optionalInteger(input.primaryPrice),
    price: optionalInteger(input.price),
    stock: optionalInteger(input.stock),
    destinations: normalizeDestinationList(input.destinations),
    imageUrls: normalizeUrlList(input.imageUrls),
    variants: rawVariants.map((raw) => {
      const row = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
      const attributes =
        row.attributes && typeof row.attributes === 'object'
          ? Object.fromEntries(
              Object.entries(row.attributes as Record<string, unknown>)
                .map(([key, value]) => [text(key), text(value)])
                .filter(([key, value]) => key && value),
            )
          : undefined;
      return {
        supplierCode: normalizeMarketplaceSupplierCode(
          row.supplierCode ?? row.supplier_code ?? row.barcode,
        ),
        price: integer(row.price),
        stock: integer(row.stock),
        active: row.active !== false && row.is_active !== false,
        colorId: text(row.colorId ?? row.color_id) || undefined,
        colorLabel: text(row.colorLabel ?? row.color) || undefined,
        sizeId: text(row.sizeId ?? row.size_id) || undefined,
        sizeLabel: text(row.sizeLabel ?? row.size) || undefined,
        attributes,
        imageUrls: normalizeUrlList(row.imageUrls ?? row.images),
        warrantyId: text(row.warrantyId ?? row.warranty_id) || undefined,
        sizeGuide: normalizeSizeGuide(row.sizeGuide ?? row.sizes),
        themeValues: normalizeThemeValues(row.themeValues ?? row.theme_values),
        orderLimit: optionalInteger(row.orderLimit ?? row.order_limit),
        shippingType: text(row.shippingType ?? row.shipping_type) || undefined,
        leadTime: optionalInteger(row.leadTime ?? row.lead_time),
      };
    }),
  };
}

export function toProductCreationVariantPayload(row: ProductCreationVariant) {
  return {
    supplier_code: row.supplierCode,
    price: row.price,
    stock: row.stock,
    is_active: row.active !== false,
    ...(row.warrantyId ? { warranty_id: Number(row.warrantyId) || undefined } : {}),
    ...(row.colorId ? { color_id: Number(row.colorId) || undefined } : {}),
    ...(row.sizeId ? { size_id: Number(row.sizeId) || undefined } : {}),
    ...(row.themeValues?.length ? { theme_values: row.themeValues } : {}),
    ...(row.sizeGuide?.length ? { sizes: row.sizeGuide } : {}),
    ...(row.orderLimit !== undefined ? { order_limit: row.orderLimit } : {}),
    ...(row.shippingType ? { shipping_type: row.shippingType } : {}),
    ...(row.leadTime !== undefined ? { lead_time: row.leadTime } : {}),
  };
}

export function validateProductCreationDraft(input: {
  platform: ProductCreationPlatform;
  categoryTheme: ProductCreationCategoryTheme;
  name?: unknown;
  vendorId?: unknown;
  categoryId?: unknown;
  variants?: Array<Partial<ProductCreationVariant>>;
  imageUrls?: unknown;
}): ProductCreationIssue[] {
  const issues: ProductCreationIssue[] = [];
  if (!text(input.name))
    issues.push({ code: 'name_required', path: 'name', message: 'عنوان محصول الزامی است.' });
  if (!text(input.vendorId))
    issues.push({
      code: 'vendor_required',
      path: 'vendorId',
      message: 'فروشندهٔ مقصد را انتخاب کنید.',
    });
  if (!text(input.categoryId))
    issues.push({
      code: 'category_required',
      path: 'categoryId',
      message: 'دستهٔ مقصد را انتخاب کنید.',
    });
  const variants = input.variants ?? [];
  if (!variants.length)
    issues.push({
      code: 'variants_required',
      path: 'variants',
      message: 'حداقل یک واریانت لازم است.',
    });
  const seen = new Map<string, number>();
  variants.forEach((row, index) => {
    const supplierCode = text(row.supplierCode ?? '');
    if (!supplierCode)
      issues.push({
        code: 'supplier_code_required',
        path: `variants.${index}.supplierCode`,
        message: 'کد فروشنده برای read-back الزامی است.',
      });
    else if (seen.has(supplierCode))
      issues.push({
        code: 'duplicate_supplier_code',
        path: `variants.${index}.supplierCode`,
        message: `کد فروشنده با ردیف ${seen.get(supplierCode)! + 1} تکراری است.`,
      });
    else seen.set(supplierCode, index);
    if (!Number.isFinite(Number(row.price)) || Number(row.price) <= 0)
      issues.push({
        code: 'price_invalid',
        path: `variants.${index}.price`,
        message: 'قیمت باید بیشتر از صفر باشد.',
      });
    if (!Number.isFinite(Number(row.stock)) || Number(row.stock) < 0)
      issues.push({
        code: 'stock_invalid',
        path: `variants.${index}.stock`,
        message: 'موجودی نمی‌تواند منفی باشد.',
      });
    if (input.categoryTheme === 'colored' && !text(row.colorId) && !text(row.colorLabel))
      issues.push({
        code: 'color_required',
        path: `variants.${index}.colorId`,
        message: 'رنگ این واریانت مشخص نشده است.',
      });
    if (input.categoryTheme === 'sized' && !text(row.sizeId) && !text(row.sizeLabel))
      issues.push({
        code: 'size_required',
        path: `variants.${index}.sizeId`,
        message: 'سایز این واریانت مشخص نشده است.',
      });
  });
  if (input.platform === 'digikala' && !normalizeUrlList(input.imageUrls).length)
    issues.push({
      code: 'image_required',
      path: 'imageUrls',
      message: 'حداقل یک تصویر معتبر برای دیجی‌کالا لازم است.',
    });
  return issues;
}

function isVerified(row: { readbackVerified?: boolean; readback?: { verified?: boolean } }) {
  return row.readbackVerified === true || row.readback?.verified === true;
}

export function deriveProductCreationOperationStatus(
  rows: Array<{
    status: ProductCreationVariantStatus | string;
    readbackVerified?: boolean;
    readback?: { verified?: boolean };
  }>,
): ProductCreationOperationStatus {
  if (!rows.length) return 'blocked';
  const verified = rows.filter(isVerified).length;
  const pending = rows.filter(
    (row) =>
      !isVerified(row) &&
      [
        'accepted_unverified',
        'submission_started',
        'pending_reconciliation',
        'timeout_unknown',
        'rate_limited',
      ].includes(row.status),
  ).length;
  const failed = rows.filter(
    (row) =>
      !isVerified(row) &&
      ['failed', 'validation_failed', 'auth_failed', 'ambiguous', 'skipped'].includes(row.status),
  ).length;
  if (verified === rows.length) return 'verified';
  if (verified > 0) return 'partial';
  if (pending > 0)
    return rows.some((row) => row.status === 'timeout_unknown')
      ? 'timeout_unknown'
      : 'pending_reconciliation';
  if (failed === rows.length) return 'failed';
  return 'partial';
}

export function classifyProductCreationFailure(input: {
  httpStatus?: number;
  error?: unknown;
  readbackMismatch?: boolean;
}): ProductCreationFailure {
  if (input.readbackMismatch)
    return { category: 'readback', retryable: false, message: 'مقدار مقصد با درخواست برابر نیست.' };
  const status = Number(input.httpStatus);
  if (status === 400 || status === 422)
    return {
      category: 'validation',
      retryable: false,
      message: 'اطلاعات ارسالی توسط پلتفرم پذیرفته نشد.',
    };
  if (status === 401 || status === 403)
    return {
      category: 'auth',
      retryable: false,
      message: 'احراز هویت یا دسترسی فروشنده معتبر نیست.',
    };
  if (status === 429)
    return {
      category: 'rate_limit',
      retryable: true,
      message: 'محدودیت نرخ درخواست؛ بعداً بررسی مجدد شود.',
    };
  if (status >= 500 && status <= 599)
    return { category: 'upstream', retryable: true, message: 'سرویس پلتفرم موقتاً پاسخ‌گو نیست.' };
  const message = (
    input.error instanceof Error ? input.error.message : String(input.error ?? '')
  ).toLowerCase();
  if (/timeout|timed out|etimedout|eai_again|enotfound|econnreset|network/i.test(message))
    return { category: 'network', retryable: true, message: 'ارتباط با پلتفرم پایدار نیست.' };
  return {
    category: 'unknown',
    retryable: false,
    message: 'خطای ناشناخته؛ نیازمند بررسی دستی است.',
  };
}

function stable(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stable).join(',')}]`;
  return `{${Object.entries(value as Record<string, unknown>)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, item]) => `${JSON.stringify(key)}:${stable(item)}`)
    .join(',')}}`;
}

export function buildProductCreationRequestKey(input: {
  sourceProductId: string;
  payload: Record<string, unknown>;
  destinations: ProductCreationDestination[];
}): string {
  const destinations = input.destinations
    .map((item) => ({ ...item, vendorId: text(item.vendorId), categoryId: text(item.categoryId) }))
    .sort((a, b) => stable(a).localeCompare(stable(b)));
  return `marketplace-product-create:v2:${text(input.sourceProductId)}:${stable({ payload: input.payload, destinations })}`;
}
