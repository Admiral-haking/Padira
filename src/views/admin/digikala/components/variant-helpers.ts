import { downloadAndUploadImage } from '@/services/digikala/dgk-image-utils';

export type IPrefix = {
  name: string;
  prefix: string;
  last: number;
};

export type VariantFormValue = {
  sku: string;
  active: boolean;
  priceModel: 'fixed' | 'per_unit';
  priceAmount?: number;
  priceUnit?: string;
  inventoryTracking: string;
  inventoryQuantity?: number;
  inventoryLowStock?: number;
  minimumOrderQuantity?: number;
  maximumOrderQuantity?: number;
  barcode?: string;
  offerEnabled: boolean;
  offerAmount?: number;
  offerStartsAt?: string;
  offerEndsAt?: string;
  offerLabel?: string;
  mediaIds: string[];
  attributeValues: Record<string, unknown>;
};

export type DigikalaVariantCodeSource = {
  supplier_code?: unknown;
  seller_code?: unknown;
  sellerCode?: unknown;
  site_supplier_code?: unknown;
};

function normalizedCode(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

export function digikalaSupplierCode(item: DigikalaVariantCodeSource): string {
  return (
    normalizedCode(item.supplier_code) ||
    normalizedCode(item.seller_code) ||
    normalizedCode(item.sellerCode)
  );
}

export function digikalaSiteCode(item: DigikalaVariantCodeSource): string {
  return normalizedCode(item.site_supplier_code);
}

export function normalizeDigikalaSupplierCode(
  item: DigikalaVariantCodeSource,
): DigikalaVariantCodeSource & { supplier_code?: string } {
  const supplierCode = digikalaSupplierCode(item);
  return supplierCode && !normalizedCode(item.supplier_code)
    ? { ...item, supplier_code: supplierCode }
    : { ...item, supplier_code: normalizedCode(item.supplier_code) || undefined };
}

export function normalizeDigikalaVariantItems(value: unknown): DigikalaVariantCodeSource[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is DigikalaVariantCodeSource => Boolean(item && typeof item === 'object'))
    .map((item) => normalizeDigikalaSupplierCode(item));
}

export const LARGE_VARIANT_COUNT = 20;
export const AI_PROMPT_VARIANT_LIMIT = 12;
export const GALLERY_IMAGES_NORMAL = 10;
export const GALLERY_IMAGES_LARGE = 4;
export const VARIANT_IMAGE_CONCURRENCY = 4;
export const MAX_AI_EXTRA_IMAGE_UPLOADS = 24;
export const DRAFT_KEY_PREFIX = 'dgk-import-draft:';
export const RESERVED_CODES_PREFIX = 'dgk-reserved-codes:';

export const UNIT_OPTIONS = [
  { value: 'unit', label: 'عدد' },
  { value: 'pair', label: 'جفت' },
  { value: 'kg', label: 'کیلوگرم' },
  { value: 'g', label: 'گرم' },
  { value: 'lb', label: 'پوند' },
  { value: 'oz', label: 'اونس' },
  { value: 'l', label: 'لیتر' },
  { value: 'ml', label: 'میلی‌لیتر' },
] as const;

export function uniqueStrings(values: unknown[]): string[] {
  return Array.from(
    new Set(values.map((value) => (typeof value === 'string' ? value.trim() : '')).filter(Boolean)),
  );
}

/**
 * Build the complete image source list for an import.
 *
 * Digikala's public product endpoint may return only the primary product
 * image, while the authenticated seller-variant response still contains one
 * image per colour/variant.  A successful public request must therefore not
 * discard the variant images; they are a safe, provider-owned gallery
 * fallback, not an AI-generated URL.
 */
export function mergeDigikalaGalleryImageUrls(
  gallery: unknown[],
  variantItems: unknown[],
): string[] {
  const variantImages = variantItems.flatMap((item) => {
    if (!item || typeof item !== 'object') return [];
    const value = item as Record<string, unknown>;
    return [value.image_src, value.imageUrl, value.image_url, value.thumbnail, value.thumbnail_url];
  });

  return uniqueStrings([...gallery, ...variantImages]);
}

export function cleanImageUrl(value: string): string {
  // Digikala image URLs can carry signed/query parameters. Removing them can
  // turn an otherwise valid source into an expired or incomplete URL.
  return value.trim().split('#')[0];
}

/**
 * Stock to import for a Digikala variant. `marketplace_seller_stock` is the
 * figure every other Digikala path uses (the missing-variants import and the
 * sync jobs), so it stays authoritative here; `left_consumer` only stands in
 * when it is absent. The old prompt told the model to read `left_consumer`
 * instead, which disagreed with the code that then overwrote its answer.
 */
export function dgkSellableStock(item: any): number {
  const sellerStock = Number(item?.marketplace_seller_stock);
  if (Number.isFinite(sellerStock)) return Math.max(0, sellerStock);
  const left = Number(item?.left_consumer);
  return Number.isFinite(left) ? Math.max(0, left) : 0;
}

/** The seller sale price in Rial, with the cash price as endpoint fallback. */
export function dgkSalePriceRial(item: any): number {
  const sale = Number(item?.price_sale);
  if (Number.isFinite(sale) && sale > 0) return Math.round(sale);
  const cash = Number(item?.cash_selling_price);
  return Number.isFinite(cash) && cash > 0 ? Math.round(cash) : 0;
}

/** Digikala prices are returned in Rial; admin tables display Toman. */
export function dgkPriceTomanLabel(value: unknown): string {
  const rial = Number(value);
  if (!Number.isFinite(rial) || rial <= 0) return '—';
  return `${Math.round(rial / 10).toLocaleString('fa-IR')} تومان`;
}

/**
 * Active discount on a Digikala variant, in Rials, or 0 when there is none.
 * Matches the gate the sync path already uses (`is_in_promotion` AND a real
 * promotion price below the sale price) rather than merely "promotion_price
 * exists", which is truthy even for non-discounted variants.
 */
export function dgkOfferAmount(item: any): number {
  const priceSale = dgkSalePriceRial(item);
  const promotion = Number(item?.promotion_price) || 0;
  if (!item?.is_in_promotion || promotion <= 0 || promotion >= priceSale) return 0;
  return priceSale - promotion;
}

/**
 * The variant fields the AI prompt genuinely reads. `sku_config` carries the
 * colour/size that drive variant-level attributeValues — the model's actual job
 * here — so it is flattened into the payload instead of being dropped. Prices,
 * stock and offers are NOT sent for the model to echo back: the import computes
 * them from this same item afterwards (see {@link normalizeGeneratedVariants}),
 * so asking for them would only buy tokens for values we overwrite.
 */
export function compactDigikalaVariant(item: any) {
  const compact: Record<string, unknown> = {
    sku: String(item?.product_variant_id || item?.id || ''),
    title: item?.title,
  };
  const color = String(item?.sku_config?.color ?? '').trim();
  const size = String(item?.sku_config?.size ?? '').trim();
  if (color) compact.color = color;
  if (size) compact.size = size;
  return compact;
}

const COMMON_DIGIKALA_COLORS: Record<string, string> = {
  black: 'مشکی',
  white: 'سفید',
  red: 'قرمز',
  blue: 'آبی',
  green: 'سبز',
  yellow: 'زرد',
  orange: 'نارنجی',
  pink: 'صورتی',
  purple: 'بنفش',
  brown: 'قهوه‌ای',
  grey: 'طوسی',
  gray: 'طوسی',
  beige: 'بژ',
  cream: 'کرم',
  navy: 'سرمه‌ای',
  gold: 'طلایی',
  silver: 'نقره‌ای',
  asali: 'عسلی',
  olive: 'زیتونی',
  kalabasi: 'کالباسی',
  multi: 'چندرنگ',
  shiri: 'شیری',
  'black-and-white': 'مشکی-سفید',
  'white-blue': 'سفید-آبی',
  'white-gray': 'سفید-طوسی',
  'white-yellow': 'سفید-زرد',
  'white-red': 'سفید-قرمز',
  yasi: 'یاسی',
  noghrei: 'نقره‌ای',
  burgundy: 'شرابی',
  copper: 'مسی',
  coral: 'مرجانی',
  coffee: 'قهوه‌ای',
  'brown-tire': 'قهوه‌ای',
  'brown-roshan': 'قهوه‌ای روشن',
  'light-cream': 'کرم روشن',
  'pale-pink': 'صورتی روشن',
  khaki: 'خاکی',
  graydark: 'طوسی تیره',
  'black-cream': 'مشکی-کرم',
  'light-brown': 'قهوه‌ای روشن',
  'dark-green': 'سبز تیره',
  kalbasi: 'کالباسی',
  'pink-light': 'صورتی روشن',
  talaei: 'طلایی',
  'lilac-purple': 'یاسی-بنفش',
  eshterah: 'اشتری',
};

/** Prefer Digikala's Persian theme label over the API's English sku_config value. */
export function dgkColorName(item: any): string {
  const themes = Array.isArray(item?.theme_values) ? item.theme_values : [];
  const colorTheme = themes.find((theme: any) => {
    const label = String(
      theme?.themeLabel ?? theme?.theme_label ?? theme?.themeType ?? theme?.theme_type ?? '',
    ).toLowerCase();
    return label.includes('رنگ') || label.includes('color') || label.includes('colour');
  });
  const colorValue =
    colorTheme?.themeValue ?? colorTheme?.theme_value ?? colorTheme?.value ?? colorTheme;
  const fa = String(
    colorValue?.titleFa ?? colorValue?.title_fa ?? colorValue?.rtlName ?? colorValue?.name ?? '',
  ).trim();
  if (fa) return fa;

  const rawValue =
    item?.sku_config?.color ??
    item?.color ??
    item?.color_name ??
    item?.colorName ??
    item?.theme_color;
  const raw = String(
    typeof rawValue === 'object'
      ? (rawValue?.titleFa ?? rawValue?.title_fa ?? rawValue?.name ?? rawValue?.title ?? '')
      : (rawValue ?? ''),
  ).trim();
  if (!raw) return '';
  return COMMON_DIGIKALA_COLORS[raw.toLowerCase()] ?? raw;
}

/**
 * AI form errors are objects (`{ type: 'manual', message: '...' }`), not
 * attribute values. Never stringify one into `[object Object]` and send it to
 * the product validator; that turns a recoverable import into a color error.
 */
export function isFormValidationError(value: unknown): boolean {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.message === 'string' &&
    (candidate.type === 'manual' || candidate.type === 'validation' || 'ref' in candidate)
  );
}

export function sanitizeGeneratedAttributeValues(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const result: Record<string, unknown> = {};
  for (const [key, raw] of Object.entries(value as Record<string, unknown>)) {
    if (isFormValidationError(raw)) continue;
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      const candidate = raw as Record<string, unknown>;
      const scalar = candidate.key ?? candidate.name ?? candidate.rtlName;
      if (typeof scalar === 'string' && scalar.trim()) result[key] = scalar.trim();
      continue;
    }
    if (Array.isArray(raw)) {
      const clean = raw.filter((item) => !isFormValidationError(item));
      if (clean.length) result[key] = clean;
      continue;
    }
    result[key] = raw;
  }
  return result;
}

/** Parse model output without letting markdown fences or truncated JSON abort an import. */
export function parseGeneratedProductResponse(content: unknown): Record<string, any> {
  if (content && typeof content === 'object') return content as Record<string, any>;
  if (typeof content !== 'string') return {};
  const text = content
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '');
  try {
    const parsed = JSON.parse(text);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    const start = text.indexOf('{');
    const end = text.lastIndexOf('}');
    if (start < 0 || end <= start) return {};
    try {
      const parsed = JSON.parse(text.slice(start, end + 1));
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    } catch {
      return {};
    }
  }
}

function normalizeColorLookupValue(value: unknown): string {
  return String(value ?? '')
    .trim()
    .toLocaleLowerCase('fa-IR')
    .replace(/[يى]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[\u200c\u200f]/g, '')
    .replace(/\s+/g, ' ');
}

/** Resolve a marketplace color to the selected product type's canonical key. */
export function canonicalDigikalaColor(item: any, productType?: any): string {
  const raw = dgkColorName(item);
  if (!raw || !productType) return raw;
  const colorAttribute = (productType.attributes ?? []).find(
    (attribute: any) => attribute?.kind === 'color' || attribute?.key === 'color',
  );
  const values = Array.isArray(colorAttribute?.values)
    ? colorAttribute.values
    : Array.isArray(colorAttribute?.enumValues)
      ? colorAttribute.enumValues.map((name: unknown) => ({ key: String(name), name }))
      : [];
  const wanted = normalizeColorLookupValue(raw);
  const sourceRaw = normalizeColorLookupValue(item?.sku_config?.color);
  const match = values.find((value: any) => {
    const aliases = Array.isArray(value?.aliases) ? value.aliases : [];
    const candidates = [value?.key, value?.name, value?.rtlName, ...aliases]
      .map(normalizeColorLookupValue)
      .filter(Boolean);
    return candidates.includes(wanted) || (sourceRaw && candidates.includes(sourceRaw));
  });
  return match?.key ? String(match.key) : raw;
}

export function dgkActive(item: any): boolean {
  const value = item?.active ?? item?.is_active ?? item?.variant_active;
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value !== 0;
  if (typeof value === 'string')
    return !['false', '0', 'inactive', 'disabled', 'off'].includes(value.trim().toLowerCase());
  return true;
}

export function dgkSizeName(item: any): string {
  const direct = item?.sku_config?.size;
  if (direct != null && typeof direct === 'object')
    return String(
      direct?.titleFa ?? direct?.title_fa ?? direct?.name ?? direct?.title ?? '',
    ).trim();
  if (direct != null && String(direct).trim()) return String(direct).trim();
  const themes = Array.isArray(item?.theme_values) ? item.theme_values : [];
  const sizeTheme = themes.find((theme: any) => {
    const label = String(
      theme?.themeLabel ?? theme?.theme_label ?? theme?.themeType ?? '',
    ).toLowerCase();
    return label.includes('سایز') || label.includes('size') || label.includes('sized');
  });
  const value = sizeTheme?.themeValue ?? sizeTheme?.theme_value ?? sizeTheme?.value ?? sizeTheme;
  return String(
    value?.titleFa ?? value?.title_fa ?? value?.name ?? value?.title ?? value ?? '',
  ).trim();
}

export function clonePlain<T>(value: T): T {
  return value == null ? value : JSON.parse(JSON.stringify(value));
}

export function variantCodeKey(
  item: { product_variant_id?: unknown; id?: unknown },
  index: number,
): string {
  return String(item?.product_variant_id ?? item?.id ?? index);
}

export async function copyTextToClipboard(text: string) {
  if (window.navigator.clipboard?.writeText) {
    try {
      await window.navigator.clipboard.writeText(text);
      return;
    } catch {
      // Some browsers reject Clipboard API outside secure contexts; use the legacy fallback below.
    }
  }

  const input = document.createElement('textarea');
  input.value = text;
  input.setAttribute('readonly', 'true');
  input.style.position = 'fixed';
  input.style.insetInlineStart = '-9999px';
  document.body.appendChild(input);
  input.select();
  const copied = document.execCommand('copy');
  document.body.removeChild(input);
  if (!copied) {
    throw new Error('clipboard_copy_failed');
  }
}

/**
 * Build the form variants from the Digikala items, taking ONLY `attributeValues`
 * (and any image hints) from the AI response.
 *
 * Everything else — sku, barcode, price, stock, offer, order limits — is derived
 * from the marketplace item, because it is exactly derivable and the model has no
 * information we don't. Letting the model echo those numbers used to mean paying
 * output tokens for values this function overwrote anyway, while any drift showed
 * up as a mis-filled form field.
 *
 * Prices stay in Rials here; the caller converts to Toman once, uniformly.
 */
export function normalizeGeneratedVariants(
  variants: unknown,
  dgkItems: any[],
  productType?: any,
): VariantFormValue[] {
  const aiVariants = Array.isArray(variants)
    ? (variants.filter((variant) => variant && typeof variant === 'object') as VariantFormValue[])
    : [];

  const bySku = new Map<string, VariantFormValue>();
  const byBarcode = new Map<string, VariantFormValue>();
  aiVariants.forEach((variant) => {
    const sku = String(variant?.sku ?? '').trim();
    const barcode = String(variant?.barcode ?? '').trim();
    if (sku) bySku.set(sku, variant);
    if (barcode) byBarcode.set(barcode, variant);
  });

  const template = aiVariants[0] ? clonePlain(aiVariants[0]) : undefined;

  return dgkItems.map((item, index) => {
    const dgkSku = String(item?.product_variant_id || item?.id || index + 1);
    const supplierCode = typeof item?.supplier_code === 'string' ? item.supplier_code.trim() : '';
    const matched =
      bySku.get(dgkSku) ||
      (supplierCode ? byBarcode.get(supplierCode) : undefined) ||
      template ||
      {};
    const base = clonePlain(matched) as VariantFormValue;
    const priceSale = dgkSalePriceRial(item);
    const offerAmount = dgkOfferAmount(item);
    const maxPerOrder = Number(item?.maximum_per_order);
    const color = canonicalDigikalaColor(item, productType);
    const size = dgkSizeName(item);
    const attributeValues = {
      ...sanitizeGeneratedAttributeValues(base.attributeValues),
      ...(color ? { color } : {}),
      ...(size ? { size } : {}),
    };

    return {
      ...base,
      sku: dgkSku,
      barcode: supplierCode || dgkSku,
      active: dgkActive(item),
      priceModel: 'fixed',
      priceAmount: Number.isFinite(priceSale) ? Math.max(0, priceSale) : 0,
      priceUnit: 'unit',
      inventoryTracking: 'unit',
      inventoryQuantity: dgkSellableStock(item),
      inventoryLowStock: 0,
      minimumOrderQuantity: 1,
      maximumOrderQuantity: Number.isFinite(maxPerOrder) && maxPerOrder > 0 ? maxPerOrder : 10,
      offerEnabled: offerAmount > 0,
      offerAmount,
      offerLabel: offerAmount > 0 ? 'تخفیف ویژه' : '',
      mediaIds: Array.isArray(base.mediaIds) ? base.mediaIds : [],
      attributeValues,
    };
  });
}

/** Convert the Rial values emitted by Digikala into the site's Toman form unit. */
export function convertNormalizedDigikalaPricesToToman(
  variants: VariantFormValue[],
): VariantFormValue[] {
  return variants.map((variant) => ({
    ...variant,
    priceAmount: Math.round((Number(variant.priceAmount) || 0) / 10),
    offerAmount: Math.round((Number(variant.offerAmount) || 0) / 10),
  }));
}

export async function uploadImagesByUrl(
  imageUrls: string[],
  concurrency = VARIANT_IMAGE_CONCURRENCY,
): Promise<Map<string, string>> {
  const urls = uniqueStrings(imageUrls.map(cleanImageUrl)).filter(Boolean);
  const result = new Map<string, string>();

  for (let index = 0; index < urls.length; index += concurrency) {
    const chunk = urls.slice(index, index + concurrency);
    const uploaded = await Promise.allSettled(
      chunk.map(async (url) => [url, await downloadAndUploadImage(url)] as const),
    );
    uploaded.forEach((item) => {
      if (item.status === 'fulfilled') {
        result.set(item.value[0], item.value[1]);
      }
    });
  }

  return result;
}

export function persistImportDraft(productId: number | string, object: unknown): string | null {
  if (typeof window === 'undefined') return null;

  try {
    const key = `${DRAFT_KEY_PREFIX}${productId}:${Date.now()}`;
    window.localStorage.setItem(key, JSON.stringify(object));

    Object.keys(window.localStorage)
      .filter((item) => item.startsWith(DRAFT_KEY_PREFIX) && item !== key)
      .slice(0, -4)
      .forEach((item) => window.localStorage.removeItem(item));

    return key;
  } catch (error) {
    console.error('Failed to persist Digikala import draft', error);
    return null;
  }
}

export function mapGeneratedCategoryIds(
  values: unknown,
  categoryOptions: Array<{ id?: unknown; path?: unknown; name?: unknown }> = [],
): string[] {
  const requested = (Array.isArray(values) ? values : values == null ? [] : [values])
    .map((item) => String(item ?? '').trim())
    .filter(Boolean);
  const normalized = categoryOptions.map((category) => ({
    id: String(category?.id ?? '').trim(),
    path: String(category?.path ?? '')
      .trim()
      .toLowerCase(),
    name: String(category?.name ?? '')
      .trim()
      .toLowerCase(),
  }));
  const mapped = requested
    .map((value) => {
      const lower = value.toLowerCase();
      return (
        normalized.find((category) => category.id === value)?.id ||
        normalized.find((category) => category.path === lower)?.id ||
        normalized.find((category) => category.name === lower)?.id ||
        normalized.find(
          (category) =>
            (category.path && category.path.includes(lower)) ||
            (category.path && lower.includes(category.path)),
        )?.id ||
        normalized.find(
          (category) =>
            (category.name && category.name.includes(lower)) ||
            (category.name && lower.includes(category.name)),
        )?.id ||
        ''
      );
    })
    .filter(Boolean);
  return Array.from(new Set(mapped));
}
