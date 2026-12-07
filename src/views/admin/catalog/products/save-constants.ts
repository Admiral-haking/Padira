import type { ProductStatus } from '@/business/model-access/catalog/Product';

export const PRICE_MODEL_OPTIONS = [
  { value: 'fixed', label: 'قیمت ثابت' },
  { value: 'per_unit', label: 'بر اساس واحد' },
] as const;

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

export const STATUS_OPTIONS: Array<{ value: ProductStatus; label: string }> = [
  { value: 'draft', label: 'پیش‌نویس' },
  { value: 'active', label: 'فعال' },
  { value: 'archived', label: 'آرشیو' },
];
