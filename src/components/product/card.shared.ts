import { colorHexForName } from '@/services/catalog/product-color';

export type ProductDigikalaOffer = {
  productUrl: string;
  imageUrl?: string;
  title?: string;
  finalPrice: number;
  originalPrice?: number;
  discountPercent?: number;
  vendorId?: string;
};

export type ProductCardProps = {
  id: string;
  slug: string;
  title: string;
  /** Free-text brand from the product document; shown as the card's eyebrow line. */
  brand?: string;
  finalPrice: number;
  originalPrice?: number;
  discountPercent?: number;
  inStock: boolean;
  stockCount?: number;
  rating?: number;
  reviewCount?: number;
  imageUrl?: string;
  colors?: string[];
  sizes?: string[];
  priorityImage?: boolean;
  digikalaOffer?: ProductDigikalaOffer;
  /** Lets each storefront placement decide whether the optional Digikala panel is shown. */
  showDigikalaOffer?: boolean;
  layoutVariant?: 'default' | 'featured' | 'compact';
  /**
   * Categories this product belongs to, as plain id strings.
   *
   * Carried on the card purely so the homepage's tabbed sections can filter an
   * already-loaded product set in the browser instead of refetching per tab.
   * The card itself never renders it.
   */
  categoryIds?: string[];
};

export const CURRENCY_LABEL = 'تومان';
export const CURRENCY_MARK_SRC = '/payment-logos/toman-mark.png';
export const FALLBACK_IMAGE = '/posters/padira-category-materials.svg';
/**
 * Card accent colour. Bound to the theme's `secondary` palette (a CSS variable)
 * so cards stay in sync with the active colour scheme (light/dark) instead of a
 * hard-coded red. Use {@link ACCENT_CHANNEL} when you need an alpha-blended shade.
 */
export const ACCENT = 'var(--mui-palette-secondary-main)';
export const ACCENT_CONTRAST = 'var(--mui-palette-secondary-contrastText)';
export const ACCENT_CHANNEL = 'var(--mui-palette-secondary-mainChannel)';
export const LOW_STOCK_THRESHOLD = 5;
export const WISHLIST_KEY = 'app:wishlist:v1';
export const COMPARE_KEY = 'app:compare-products:v1';
export const COMPARE_LIMIT = 4;

/**
 * The Digikala offer is an optional outbound marketplace card. Keep the
 * storefront default enabled so existing stores do not unexpectedly lose a
 * conversion path when this setting is introduced.
 */
export const DEFAULT_SHOW_DIGIKALA_OFFER_ON_PRODUCT_CARDS = true;

function normalizeColorToken(value: unknown): string {
  return String(value ?? '')
    .trim()
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[\u200c\u200f]/g, '')
    .replace(/[،,:؛]/g, ' ')
    .replace(/[\-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}
function colorObjectValue(value: unknown): unknown {
  if (!value || typeof value !== 'object') return value;
  const record = value as Record<string, unknown>;
  return (
    record.hex ??
    record.code ??
    record.css ??
    record.color ??
    record.value ??
    record.name ??
    record.rtlName ??
    record.key ??
    record.label
  );
}
function hashFallback(value: string): string {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1)
    hash = (hash * 31 + value.charCodeAt(index)) | 0;
  return `hsl(${Math.abs(hash) % 360} 62% 55%)`;
}
const COMMON_COLOR_SWATCHES: Record<string, string> = {
  مشکی: '#000000',
  black: '#000000',
  meshki: '#000000',
  سفید: '#FFFFFF',
  white: '#FFFFFF',
  sefid: '#FFFFFF',
  قرمز: '#D32F2F',
  red: '#D32F2F',
  ghermez: '#D32F2F',
  آبی: '#1976D2',
  blue: '#1976D2',
  abi: '#1976D2',
  سبز: '#388E3C',
  green: '#388E3C',
  sabz: '#388E3C',
  زرد: '#FBC02D',
  yellow: '#FBC02D',
  zard: '#FBC02D',
  صورتی: '#E91E63',
  pink: '#E91E63',
  surati: '#E91E63',
  بنفش: '#7B1FA2',
  purple: '#7B1FA2',
  banafshe: '#7B1FA2',
  نارنجی: '#F57C00',
  orange: '#F57C00',
  narenji: '#F57C00',
  'قهوه ای': '#6D4C41',
  brown: '#6D4C41',
  ghahvei: '#6D4C41',
  navyblue: '#14213D',
  'آبی نفتی': '#14213D',
  طوسی: '#757575',
  gray: '#757575',
  grey: '#757575',
  toosi: '#757575',
  کرم: '#F5E6C8',
  cream: '#F5E6C8',
  karam: '#F5E6C8',
};
export function resolveColorSwatch(value: unknown): string {
  const raw = normalizeColorToken(colorObjectValue(value));
  if (!raw) return '#BDBDBD';
  if (/^#?(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(raw))
    return raw.startsWith('#') ? raw : `#${raw}`;
  if (/^(?:rgb|hsl)a?\(/i.test(raw)) return raw;
  const canonical = colorHexForName(raw);
  if (canonical) return canonical;
  if (COMMON_COLOR_SWATCHES[raw]) return COMMON_COLOR_SWATCHES[raw];
  return hashFallback(raw);
}
export function extractColorValue(value: unknown): string | undefined {
  const candidate = colorObjectValue(value);
  if (typeof candidate !== 'string' && typeof candidate !== 'number') return undefined;
  const normalized = String(candidate).trim();
  return normalized || undefined;
}

/**
 * Site-config values are persisted as mixed data and older installations may
 * have stored booleans as strings. Only an explicit false disables the
 * marketplace card; malformed or missing values retain the legacy behaviour.
 */
export function resolveShowDigikalaOfferOnProductCards(value: unknown): boolean {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    if (normalized === 'false') return false;
    if (normalized === 'true') return true;
  }
  return DEFAULT_SHOW_DIGIKALA_OFFER_ON_PRODUCT_CARDS;
}

export function faNumber(value: number): string {
  return new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 0 }).format(
    Number.isFinite(value) ? value : 0,
  );
}

export function formatPrice(value: number): string {
  const normalized = Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
  return faNumber(normalized);
}
