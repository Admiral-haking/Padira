function token(input: unknown): string {
  return String(input ?? '')
    .trim()
    .toLowerCase()
    .replace(/[يى]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[\u200c\u200f\u200e]/g, '')
    .replace(/[\s_-]+/g, '');
}

const UNIT_ALIASES: Record<string, string> = {
  unit: 'unit',
  number: 'unit',
  item: 'unit',
  piece: 'unit',
  عدد: 'unit',
  عددی: 'unit',
  قلم: 'unit',
  pair: 'pair',
  جفت: 'pair',
  جفتی: 'pair',
  kg: 'kg',
  kilogram: 'kg',
  کیلو: 'kg',
  کیلوگرم: 'kg',
  g: 'g',
  gram: 'g',
  گرم: 'g',
  lb: 'lb',
  pound: 'lb',
  پوند: 'lb',
  oz: 'oz',
  ounce: 'oz',
  اونس: 'oz',
  l: 'l',
  liter: 'l',
  litre: 'l',
  لیتر: 'l',
  ml: 'ml',
  milliliter: 'ml',
  میلیلیتر: 'ml',
};

const PRICE_MODEL_ALIASES: Record<string, string> = {
  fixed: 'fixed',
  ثابت: 'fixed',
  قیمتثابت: 'fixed',
  perunit: 'per_unit',
  واحدی: 'per_unit',
  براساسواحد: 'per_unit',
  به‌ازایواحد: 'per_unit',
};

const STATUS_ALIASES: Record<string, string> = {
  draft: 'draft',
  پیشنویس: 'draft',
  active: 'active',
  فعال: 'active',
  archived: 'archived',
  archive: 'archived',
  بایگانی: 'archived',
  بایگانیشده: 'archived',
};

export function normalizeAIProductFormValue(path: string, value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item, index) => normalizeAIProductFormValue(`${path}.${index}`, item));
  }
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, nestedValue]) => [
        key,
        normalizeAIProductFormValue(path ? `${path}.${key}` : key, nestedValue),
      ]),
    );
  }
  const normalized = token(value);
  if (/\.(?:inventoryTracking|priceUnit)$/.test(path)) {
    return UNIT_ALIASES[normalized] ?? value;
  }
  if (/\.priceModel$/.test(path)) {
    return PRICE_MODEL_ALIASES[normalized] ?? value;
  }
  if (path === 'status') {
    return STATUS_ALIASES[normalized] ?? value;
  }
  if (/\.(?:active|offerEnabled|showInCart)$/.test(`.${path}`) && typeof value === 'string') {
    if (['true', '1', 'yes', 'بله', 'فعال'].includes(normalized)) return true;
    if (['false', '0', 'no', 'خیر', 'غیرفعال'].includes(normalized)) return false;
  }
  return value;
}
