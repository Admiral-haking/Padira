export type BulkPriceMode = 'set' | 'increase' | 'decrease';

export function validateBulkDiscount(input: {
  targets: string[];
  percent?: number;
  finalPrice?: number;
  startsAt?: string;
  endsAt?: string;
}): string | null {
  if (input.targets.includes('dgk') && (!input.startsAt || !input.endsAt)) {
    return 'برای تخفیف دیجی‌کالا، تاریخ شروع و پایان را انتخاب کنید';
  }
  if (input.percent === 0 && input.targets.some((target) => target !== 'site')) {
    return 'پاک‌کردن تخفیف فقط برای سایت انجام می‌شود؛ مقصد مارکت‌پلیس را جدا کنید';
  }
  if (
    input.finalPrice !== undefined &&
    (!Number.isFinite(input.finalPrice) || input.finalPrice <= 0)
  ) {
    return 'قیمت نهایی تخفیف معتبر نیست';
  }
  if (
    input.finalPrice === undefined &&
    (!Number.isFinite(input.percent) || (input.percent ?? 0) < 0 || (input.percent ?? 0) >= 100)
  ) {
    return 'درصد تخفیف باید بین صفر و صد باشد';
  }
  return null;
}

export function buildBulkAttributePatch(input: { key: string; value: string; multiple: boolean }) {
  const values = input.value
    .split(/[،,]/)
    .map((value) => value.trim())
    .filter(Boolean);

  return {
    key: input.key.trim(),
    value: input.multiple ? values : input.value.trim(),
  };
}

export function buildBulkPrice(input: {
  targets: string[];
  mode: BulkPriceMode;
  value: number;
  roundTo?: number;
}) {
  return {
    targets: input.targets,
    mode: input.mode,
    value: input.value,
    ...(input.mode !== 'set' && input.roundTo !== undefined
      ? { roundTo: Math.max(1, input.roundTo || 1000) }
      : {}),
  };
}

export function buildBulkDiscount(input: {
  targets: string[];
  percent?: number;
  finalPrice?: number;
  roundTo?: number;
  label?: string;
  startsAt?: string;
  endsAt?: string;
}) {
  return {
    targets: input.targets,
    ...(input.percent !== undefined ? { percent: input.percent } : {}),
    ...(input.finalPrice !== undefined ? { finalPrice: input.finalPrice } : {}),
    ...(input.roundTo !== undefined ? { roundTo: Math.max(1, input.roundTo || 1000) } : {}),
    ...(input.label ? { label: input.label } : {}),
    ...(input.startsAt ? { startsAt: input.startsAt } : {}),
    ...(input.endsAt ? { endsAt: input.endsAt } : {}),
  };
}
