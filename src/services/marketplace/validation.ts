/** Shared outbound rules for every marketplace adapter.
 *
 * The database stores sellable prices in toman and inventory in whole units.
 * Adapters convert currency only at their transport boundary; they must never
 * silently send a negative, fractional, or zero price upstream.
 */
export class MarketplaceValidationError extends Error {
  readonly code: string;
  readonly details?: Record<string, unknown>;

  constructor(code: string, message: string, details?: Record<string, unknown>) {
    super(message);
    this.name = 'MarketplaceValidationError';
    this.code = code;
    this.details = details;
  }
}

export function normalizeMarketplaceStock(value: unknown): number {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) {
    throw new MarketplaceValidationError('invalid_stock', 'موجودی باید عدد معتبر باشد', { value });
  }
  if (!Number.isInteger(numeric)) {
    throw new MarketplaceValidationError(
      'fractional_stock',
      'fractional_stock: موجودی باید عدد صحیح باشد',
      { value },
    );
  }
  const normalized = Math.max(0, numeric);
  if (!Number.isSafeInteger(normalized)) {
    throw new MarketplaceValidationError('stock_out_of_range', 'موجودی خارج از بازه مجاز است', {
      value,
    });
  }
  return normalized;
}

export function normalizeMarketplacePriceToman(value: unknown): number {
  const numeric = Number(value);
  if (!Number.isFinite(numeric) || numeric <= 0) {
    throw new MarketplaceValidationError('invalid_price', 'قیمت باید بزرگ‌تر از صفر باشد', {
      value,
    });
  }
  const normalized = Math.floor(numeric);
  if (!Number.isSafeInteger(normalized)) {
    throw new MarketplaceValidationError('price_out_of_range', 'قیمت خارج از بازه مجاز است', {
      value,
    });
  }
  return normalized;
}

export function tomanToRial(value: unknown): number {
  const toman = normalizeMarketplacePriceToman(value);
  const rial = toman * 10;
  if (!Number.isSafeInteger(rial)) {
    throw new MarketplaceValidationError('price_out_of_range', 'قیمت ریالی خارج از بازه مجاز است', {
      value,
      toman,
    });
  }
  return rial;
}

export function rialToToman(value: unknown): number {
  const numeric = Number(value);
  if (!Number.isFinite(numeric) || numeric < 0) {
    throw new MarketplaceValidationError('invalid_rial_price', 'قیمت ریالی نامعتبر است', { value });
  }
  return Math.floor(numeric / 10);
}

export function normalizeMarketplaceBarcode(value: unknown): string {
  const barcode = String(value ?? '').trim();
  if (!barcode) {
    throw new MarketplaceValidationError('missing_barcode', 'بارکد کالا الزامی است');
  }
  return barcode;
}

/** Validate a marketplace discount in the shared تومان price unit. A zero value
 * is reserved for clearing a discount; a positive discount must be strictly
 * below the base price or the upstream will reject the whole mutation. */
export function normalizeMarketplaceDiscountToman(
  basePrice: unknown,
  discountPrice: unknown,
  options: { allowClear?: boolean } = {},
): number {
  const base = normalizeMarketplacePriceToman(basePrice);
  const discount = Number(discountPrice);
  if (!Number.isFinite(discount) || discount < 0) {
    throw new MarketplaceValidationError('invalid_discount_price', 'قیمت تخفیف نامعتبر است', {
      basePrice,
      discountPrice,
    });
  }
  const rounded = Math.floor(discount);
  if (rounded === 0 && options.allowClear !== false) return 0;
  if (rounded <= 0 || rounded >= base) {
    throw new MarketplaceValidationError(
      'discount_not_below_base_price',
      'قیمت تخفیف باید کمتر از قیمت پایه باشد',
      { basePrice: base, discountPrice: rounded },
    );
  }
  return rounded;
}
