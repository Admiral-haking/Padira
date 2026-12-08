export const UPSELL_FALLBACK_IMAGE = '/posters/padira-category-tools.svg';
export const PRICE_FORMATTER = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 0 });

export const formatPrice = (value: number) =>
  `${PRICE_FORMATTER.format(Math.max(0, Math.floor(value)))} تومان`;

export const isPositiveNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value > 0;

export const normalizeConstraintValue = (value: unknown): number | undefined =>
  isPositiveNumber(value) ? value : undefined;

export const collectVariantIdentityKeys = (variant: Record<string, unknown>): string[] => {
  const keys = new Set<string>();
  (['id', '_id', 'sku'] as const).forEach((key) => {
    const raw = variant[key];
    if (typeof raw === 'string' && raw.trim().length > 0) {
      keys.add(raw.trim());
    }
  });
  return Array.from(keys);
};
