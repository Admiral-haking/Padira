import { Field } from '@/components/hook-form';
import { PRICEABLE_SITES } from '@/catalog/site-labels';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import AttributeFields from './attribute-fields';
import { Option, Props } from './variant-full';

import type { useVariantFullController } from './variant-full.variant-full-controller';

type Model = ReturnType<typeof useVariantFullController>;

export function renderVariantFull(model: Model) {
  const {
    onDelete,
    index,
    PRICE_MODEL_OPTIONS,
    UNIT_OPTIONS,
    basePrice,
    hasOfferPreview,
    discountedPrice,
    variantAttributes,
    minimized,
    inventoryStep,
  } = model;

  return (
    <div className="space-y-4">
      {!minimized ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Field.Switch name={`variants.${index}.active`} label="فعال" />
            <Button type="button" variant="outline" className="text-destructive" onClick={onDelete}>
              حذف واریانت
            </Button>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <Field.Text name={`variants.${index}.sku`} label="شناسه واریانت" required fullWidth />
            <Field.Select name={`variants.${index}.priceModel`} label="مدل قیمت" fullWidth native>
              {PRICE_MODEL_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Field.Select>
            <Field.Text
              name={`variants.${index}.priceAmount`}
              label="قیمت پایه"
              type="number"
              fullWidth
              required
            />

            {PRICEABLE_SITES.map((site) => (
              <Field.Text
                key={site.key}
                name={`variants.${index}.sitePrices.${site.key}`}
                label={`قیمت ${site.label}`}
                type="number"
                fullWidth
                helperText="خالی = همان قیمت پایه"
              />
            ))}

            <Field.Select name={`variants.${index}.priceUnit`} label="واحد قیمت" fullWidth native>
              <option value="">بدون واحد</option>
              {UNIT_OPTIONS.map((option: Option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Field.Select>

            <Field.Select
              name={`variants.${index}.inventoryTracking`}
              label="واحد موجودی"
              fullWidth
              native
            >
              {UNIT_OPTIONS.map((option: Option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Field.Select>

            <Field.Text
              name={`variants.${index}.inventoryQuantity`}
              label="تعداد موجودی"
              type="number"
              required
              fullWidth
              slotProps={{ htmlInput: { min: 0, step: inventoryStep } }}
            />
            <Field.Text
              name={`variants.${index}.inventoryLowStock`}
              label="هشدار موجودی"
              type="number"
              fullWidth
              helperText="اختیاری"
              slotProps={{ htmlInput: { min: 0, step: inventoryStep } }}
            />
            <Field.Text
              name={`variants.${index}.minimumOrderQuantity`}
              label="حداقل مقدار سفارش"
              type="number"
              fullWidth
              helperText="اختیاری"
              slotProps={{ htmlInput: { min: inventoryStep, step: inventoryStep } }}
            />
            <Field.Text
              name={`variants.${index}.maximumOrderQuantity`}
              label="حداکثر مقدار سفارش"
              type="number"
              fullWidth
              helperText="اختیاری"
              slotProps={{ htmlInput: { min: inventoryStep, step: inventoryStep } }}
            />
            <div className="md:col-span-3">
              <Field.Text name={`variants.${index}.barcode`} label="بارکد" fullWidth />
            </div>
          </div>

          <Separator />

          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-semibold">تخفیف و پیشنهاد</h3>
              <Field.Switch name={`variants.${index}.offerEnabled`} label="تخفیف فعال" />
            </div>
            <div className="grid gap-4 md:grid-cols-3">
              <Field.Text
                name={`variants.${index}.offerAmount`}
                label="مقدار تخفیف"
                type="number"
                helperText="به تومان"
                fullWidth
              />
              <Field.JalaliDate
                name={`variants.${index}.offerStartsAt`}
                label="شروع"
                withTime
                fullWidth
              />
              <Field.JalaliDate
                name={`variants.${index}.offerEndsAt`}
                label="پایان"
                withTime
                fullWidth
              />
              <div className="md:col-span-2">
                <Field.Text name={`variants.${index}.offerLabel`} label="برچسب" fullWidth />
              </div>
            </div>
            {hasOfferPreview ? (
              <p className="text-sm text-muted-foreground">
                <span className="mx-1 line-through">{`${basePrice.toLocaleString()} تومان`}</span>
                <span className="mx-1 font-semibold">{`${discountedPrice.toLocaleString()} تومان`}</span>
              </p>
            ) : null}
          </section>

          <Separator />

          <section className="space-y-3">
            <h3 className="font-semibold">تصاویر و رسانه‌های واریانت</h3>
            <Field.UploadImage
              name={`variants.${index}.mediaIds`}
              multiple
              helperText="تصاویر واریانت را بارگذاری یا انتخاب کنید"
            />
          </section>

          <Separator />

          <section className="space-y-3">
            <h3 className="font-semibold">ویژگی‌های واریانت</h3>
            <AttributeFields
              attributes={variantAttributes}
              namePrefix={`variants.${index}.attributeValues`}
            />
          </section>
        </>
      ) : (
        <div className="space-y-4">
          <AttributeFields
            attributes={variantAttributes}
            namePrefix={`variants.${index}.attributeValues`}
          />
          <Separator />
          <Field.UploadImage name={`variants.${index}.mediaIds`} multiple />
        </div>
      )}
    </div>
  );
}
