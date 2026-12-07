import { z } from 'zod';
import { objectIdString, slugSchema } from '@/catalog/validation/sharedSchemas';
import {
  hasSupportedInventoryPrecision,
  isDiscreteInventoryTrackingUnit,
} from '@/lib/inventory-state';
import { UNIT_ENUM } from '@/catalog/validation/productZod';

export const productSchema = z.object({
  productTypeId: objectIdString,
  title: z.string().trim().min(1, 'عنوان محصول الزامی است').max(200),
  slug: slugSchema,
  description: z.string().max(10_000).optional().default(''),
  brand: z.string().max(200).optional().default(''),
  seoTitle: z.string().max(200).optional().default(''),
  seoDescription: z.string().max(500).optional().default(''),
  videoUrl: z.string().max(500).optional().default(''),
  model3d: z
    .object({
      mediaId: objectIdString,
      filename: z.string(),
      autoRotate: z.boolean(),
      initialRotation: z.number().min(-180).max(180),
      backgroundColor: z.string().regex(/^#[0-9A-F]{6}$/i),
      lightIntensity: z.number().min(0.2).max(3),
    })
    .optional(),
  status: z.enum(['draft', 'active', 'archived']),
  showInCart: z.boolean().optional().default(false),
  bundleProductIds: z.array(objectIdString).optional().default([]),
  categories: z.array(objectIdString).optional().default([]),
  attributeValues: z.record(z.any(), z.any()).optional().default({}),
  variants: z
    .array(
      z
        .object({
          _id: z
            .string()
            .regex(/^[0-9a-fA-F]{24}$/, 'شناسه واریانت معتبر نیست')
            .optional(),
          sku: z.string().trim().min(1, 'شناسه واریانت الزامی است').max(120),
          active: z.boolean().optional(),
          priceModel: z.enum(['fixed', 'per_unit']),
          priceAmount: z
            .number({ error: 'قیمت پایه واریانت را وارد کنید' })
            .int('قیمت باید عدد صحیح باشد')
            .nonnegative('قیمت نباید منفی باشد'),
          // Per-storefront prices, keyed by site key. Omitted keys inherit
          // priceAmount — see services/catalog/sitePricing.ts.
          sitePrices: z
            .record(z.string(), z.number().nonnegative('قیمت سایت نباید منفی باشد'))
            .optional(),
          priceUnit: z.enum(UNIT_ENUM).optional(),
          inventoryTracking: z.enum(UNIT_ENUM, { error: 'واحد موجودی را انتخاب کنید' }),
          inventoryQuantity: z
            .number({ error: 'تعداد موجودی الزامی است' })
            .nonnegative('موجودی نباید منفی باشد'),
          inventoryLowStock: z.number().nonnegative('حد آستانه نمی‌تواند منفی باشد').optional(),
          minimumOrderQuantity: z
            .number()
            .positive('حداقل مقدار سفارش باید بیشتر از صفر باشد')
            .optional(),
          maximumOrderQuantity: z
            .number()
            .positive('حداکثر مقدار سفارش باید بیشتر از صفر باشد')
            .optional(),
          barcode: z.string().max(120, 'حداکثر ۱۲۰ کاراکتر').optional(),
          offerEnabled: z.boolean().optional(),
          offerAmount: z
            .number()
            .int('مقدار تخفیف باید عدد صحیح باشد')
            .nonnegative('مقدار تخفیف نباید منفی باشد')
            .optional(),
          offerStartsAt: z.string().optional(),
          offerEndsAt: z.string().optional(),
          offerLabel: z.string().max(120, 'حداکثر ۱۲۰ کاراکتر').optional(),
          mediaIds: z.array(objectIdString).optional().default([]),
          attributeValues: z.record(z.any(), z.any()).optional().default({}),
        })
        .superRefine((variant, ctx) => {
          if (variant.offerEnabled && (variant.offerAmount ?? 0) > variant.priceAmount) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              path: ['offerAmount'],
              message: 'مبلغ تخفیف نمی‌تواند بیشتر از قیمت پایه باشد',
            });
          }
          if (variant.offerEnabled) {
            for (const [site, amount] of Object.entries(variant.sitePrices ?? {})) {
              if ((variant.offerAmount ?? 0) > amount) {
                ctx.addIssue({
                  code: z.ZodIssueCode.custom,
                  path: ['sitePrices', site],
                  message: 'قیمت سایت نمی‌تواند کمتر از مبلغ تخفیف باشد',
                });
              }
            }
          }
          if (!hasSupportedInventoryPrecision(variant.inventoryQuantity)) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: 'موجودی حداکثر می‌تواند سه رقم اعشار داشته باشد',
              path: ['inventoryQuantity'],
            });
          } else if (
            isDiscreteInventoryTrackingUnit(variant.inventoryTracking) &&
            !Number.isInteger(variant.inventoryQuantity)
          ) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: 'موجودی عددی و جفت باید عدد صحیح باشد',
              path: ['inventoryQuantity'],
            });
          }
          if (
            variant.inventoryLowStock !== undefined &&
            (!hasSupportedInventoryPrecision(variant.inventoryLowStock) ||
              (isDiscreteInventoryTrackingUnit(variant.inventoryTracking) &&
                !Number.isInteger(variant.inventoryLowStock)))
          ) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: 'آستانه موجودی با واحد انتخاب‌شده سازگار نیست',
              path: ['inventoryLowStock'],
            });
          }
          for (const [field, value] of [
            ['minimumOrderQuantity', variant.minimumOrderQuantity],
            ['maximumOrderQuantity', variant.maximumOrderQuantity],
          ] as const) {
            if (
              value !== undefined &&
              (!hasSupportedInventoryPrecision(value) ||
                (isDiscreteInventoryTrackingUnit(variant.inventoryTracking) &&
                  !Number.isInteger(value)))
            ) {
              ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message: 'مقدار سفارش با واحد انتخاب‌شده سازگار نیست',
                path: [field],
              });
            }
          }
          if (
            variant.offerEnabled &&
            (variant.offerAmount === undefined || Number.isNaN(variant.offerAmount))
          ) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: 'مقدار تخفیف الزامی است',
              path: ['offerAmount'],
            });
          }
          if (variant.offerEnabled && variant.offerStartsAt && variant.offerEndsAt) {
            const start = new Date(variant.offerStartsAt);
            const end = new Date(variant.offerEndsAt);
            if (!Number.isNaN(start.valueOf()) && !Number.isNaN(end.valueOf()) && start > end) {
              ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message: 'تاریخ پایان باید بعد از تاریخ شروع باشد',
                path: ['offerEndsAt'],
              });
            }
          }
          if (
            variant.minimumOrderQuantity !== undefined &&
            variant.maximumOrderQuantity !== undefined &&
            variant.minimumOrderQuantity > variant.maximumOrderQuantity
          ) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: 'حداقل مقدار سفارش نمی‌تواند بیشتر از حداکثر باشد',
              path: ['minimumOrderQuantity'],
            });
          }
        }),
    )
    .min(1, 'حداقل یک واریانت لازم است'),
});
