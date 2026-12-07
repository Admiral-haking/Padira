import { z } from 'zod';
import { hasSupportedInventoryPrecision } from '@/lib/inventory-state';

const finiteSupportedQuantity = z.coerce
  .number()
  .finite()
  .refine(hasSupportedInventoryPrecision, 'مقدار حداکثر می‌تواند سه رقم اعشار داشته باشد.');

export const positiveWmsQuantitySchema = finiteSupportedQuantity.refine(
  (value) => value > 0,
  'مقدار باید مثبت باشد.',
);

export const nonnegativeWmsQuantitySchema = finiteSupportedQuantity.refine(
  (value) => value >= 0,
  'مقدار نمی‌تواند منفی باشد.',
);

export const nonzeroWmsQuantitySchema = finiteSupportedQuantity.refine(
  (value) => value !== 0,
  'تغییر موجودی نمی‌تواند صفر باشد.',
);
