'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogOverlay,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';

import VariantFull from './variant-full';
import { UNIT_OPTIONS } from './wizard';

import type { useVariantWizardController } from './wizard.variant-wizard-controller';

type Model = ReturnType<typeof useVariantWizardController>;

export function VariantWizardView({ model }: { model: Model }) {
  const {
    open,
    onClose,
    productType,
    variantAttributes,
    remove,
    variantsWatch,
    STEPS_MAX,
    step,
    setStep,
    common,
    change,
    basePrice,
    hasOfferPreview,
    discountedPrice,
  } = model;
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  if (!mounted) return null;

  const inventoryUnit =
    UNIT_OPTIONS.find((option) => option.value === common.inventoryTracking)?.label || 'مقدار';
  const discreteInventory =
    common.inventoryTracking === 'unit' || common.inventoryTracking === 'pair';
  const inventoryMin = discreteInventory ? 1 : 0.001;
  const inventoryStep = discreteInventory ? 1 : 0.001;
  const progress = STEPS_MAX > 0 ? Math.min(100, (step / STEPS_MAX) * 100) : 0;

  return createPortal(
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose?.();
      }}
    >
      <DialogOverlay className="z-[100] bg-black/50 backdrop-blur-[2px]" />
      <DialogContent
        aria-labelledby="variant-wizard-title"
        aria-describedby="variant-wizard-description"
        dir="rtl"
        className="z-[101] flex max-h-[90dvh] max-w-xl flex-col overflow-hidden p-0"
      >
        <header className="shrink-0 space-y-3 border-b px-5 py-4 sm:px-6">
          <div className="flex items-start gap-4">
            <div className="min-w-0 flex-1 space-y-1">
              <DialogTitle id="variant-wizard-title">ساخت واریانت‌ها</DialogTitle>
              <DialogDescription id="variant-wizard-description">
                مرحلهٔ {step.toLocaleString('fa-IR')} از {STEPS_MAX.toLocaleString('fa-IR')}
                {step > 7 ? ' · تنظیم واریانت' : ' · اطلاعات مشترک محصول'}
              </DialogDescription>
            </div>
            <DialogClose aria-label="بستن ویزارد" className="rounded-md p-2 hover:bg-muted">
              <X className="size-5" aria-hidden="true" />
            </DialogClose>
          </div>
          <div
            role="progressbar"
            aria-label="پیشرفت ساخت واریانت‌ها"
            aria-valuemin={1}
            aria-valuemax={STEPS_MAX}
            aria-valuenow={Math.min(step, STEPS_MAX)}
            className="h-1.5 overflow-hidden rounded-full bg-muted"
          >
            <div
              className="h-full rounded-full bg-primary transition-[width]"
              style={{ width: `${progress}%` }}
            />
          </div>
        </header>

        <div className="min-h-56 flex-1 overflow-y-auto p-5 sm:p-6">
          <div className="mx-auto flex min-h-56 w-full max-w-lg flex-col justify-center">
            {step === 1 ? (
              <section className="space-y-4">
                <h3 className="font-semibold">مدل قیمت این محصول را انتخاب کنید:</h3>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Button
                    type="button"
                    variant={common.priceModel === 'fixed' ? 'default' : 'outline'}
                    aria-pressed={common.priceModel === 'fixed'}
                    onClick={() => change('priceModel', 'fixed')}
                    className="min-h-11"
                  >
                    قیمت ثابت
                  </Button>
                  <Button
                    type="button"
                    variant={common.priceModel === 'per_unit' ? 'default' : 'outline'}
                    aria-pressed={common.priceModel === 'per_unit'}
                    onClick={() => change('priceModel', 'per_unit')}
                    className="min-h-11"
                  >
                    قیمت بر اساس واحد
                  </Button>
                </div>
              </section>
            ) : null}

            {step === 2 ? (
              <section className="space-y-4">
                <h3 className="font-semibold">واحد قیمت محصول را انتخاب کنید:</h3>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {UNIT_OPTIONS.map((option) => (
                    <Button
                      key={option.value}
                      type="button"
                      variant={option.value === common.priceUnit ? 'default' : 'outline'}
                      aria-pressed={option.value === common.priceUnit}
                      onClick={() => change('priceUnit', option.value)}
                    >
                      {option.label}
                    </Button>
                  ))}
                </div>
              </section>
            ) : null}

            {step === 3 ? (
              <section className="space-y-4">
                <h3 className="font-semibold">واحد موجودی انبار را تعیین کنید:</h3>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {UNIT_OPTIONS.map((option) => (
                    <Button
                      key={option.value}
                      type="button"
                      variant={option.value === common.priceUnit ? 'default' : 'outline'}
                      aria-pressed={option.value === common.priceUnit}
                      onClick={() => change('priceUnit', option.value)}
                    >
                      {option.label}
                    </Button>
                  ))}
                </div>
              </section>
            ) : null}

            {step === 4 ? (
              <section className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="wizard-price">قیمت محصول</Label>
                  <Input
                    id="wizard-price"
                    type="number"
                    inputMode="numeric"
                    dir="ltr"
                    value={(common.priceAmount || 0) / 1000}
                    onChange={(event) => change('priceAmount', Number(event.target.value) * 1000)}
                  />
                  <p className="text-center text-lg font-bold tabular-nums">
                    {(common.priceAmount ?? 0).toLocaleString('fa-IR')} تومان
                  </p>
                </div>
              </section>
            ) : null}

            {step === 5 ? (
              <section className="space-y-4">
                <div className="space-y-1">
                  <h3 className="font-semibold">موجودی هر واریانت</h3>
                  <p className="text-sm text-muted-foreground">
                    برای هر واریانت چند {inventoryUnit} در انبار دارید؟
                  </p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="wizard-inventory-quantity">{inventoryUnit}</Label>
                  <Input
                    id="wizard-inventory-quantity"
                    type="number"
                    min={0}
                    step={discreteInventory ? 1 : 0.001}
                    inputMode="decimal"
                    dir="ltr"
                    value={common.inventoryQuantity ?? ''}
                    onChange={(event) => change('inventoryQuantity', Number(event.target.value))}
                  />
                </div>
              </section>
            ) : null}

            {step === 6 ? (
              <section className="space-y-4">
                <div className="space-y-1">
                  <h3 className="font-semibold">محدودهٔ سفارش این محصول</h3>
                  <p className="text-sm leading-6 text-muted-foreground">
                    حداقل و حداکثر مقدار سفارش را مشخص کنید. اگر محدودیتی ندارید، این بخش را خالی
                    بگذارید.
                  </p>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="wizard-minimum-order">حداقل مقدار</Label>
                    <Input
                      id="wizard-minimum-order"
                      type="number"
                      min={inventoryMin}
                      step={inventoryStep}
                      inputMode="decimal"
                      dir="ltr"
                      value={common.minimumOrderQuantity ?? ''}
                      onChange={(event) =>
                        change('minimumOrderQuantity', Number(event.target.value))
                      }
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="wizard-maximum-order">حداکثر مقدار</Label>
                    <Input
                      id="wizard-maximum-order"
                      type="number"
                      min={inventoryMin}
                      step={inventoryStep}
                      inputMode="decimal"
                      dir="ltr"
                      value={common.maximumOrderQuantity ?? ''}
                      onChange={(event) =>
                        change('maximumOrderQuantity', Number(event.target.value))
                      }
                    />
                  </div>
                </div>
              </section>
            ) : null}

            {step === 7 ? (
              <section className="space-y-4">
                <div className="space-y-1">
                  <h3 className="font-semibold">تخفیف ویژه</h3>
                  <p className="text-sm text-muted-foreground">
                    مبلغ تخفیف را وارد کنید؛ در صورت نداشتن تخفیف، مقدار صفر بماند.
                  </p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="wizard-offer-amount">مبلغ تخفیف (تومان)</Label>
                  <Input
                    id="wizard-offer-amount"
                    type="number"
                    inputMode="numeric"
                    dir="ltr"
                    value={(common.offerAmount || 0) / 1000}
                    onChange={(event) => change('offerAmount', Number(event.target.value) * 1000)}
                  />
                </div>
                {hasOfferPreview ? (
                  <div className="flex flex-wrap items-center justify-center gap-2 rounded-lg bg-muted/50 p-3 text-sm">
                    <span className="font-semibold">
                      {(common.offerAmount ?? 0).toLocaleString('fa-IR')} تومان تخفیف
                    </span>
                    <span className="text-muted-foreground">|</span>
                    <span className="text-muted-foreground line-through">
                      {basePrice.toLocaleString('fa-IR')} تومان
                    </span>
                    <span className="font-bold text-success-foreground">
                      {discountedPrice.toLocaleString('fa-IR')} تومان
                    </span>
                  </div>
                ) : null}
              </section>
            ) : null}

            {variantsWatch.map((field, index) => {
              const variant = variantsWatch[index];
              const variantBasePrice = Number(variant?.priceAmount ?? 0);
              const variantOfferAmount = variant?.offerEnabled
                ? Number(variant.offerAmount ?? 0)
                : 0;
              const variantHasOffer =
                Boolean(variant?.offerEnabled) && variantBasePrice > 0 && variantOfferAmount >= 0;
              const variantDiscountedPrice = Math.max(0, variantBasePrice - variantOfferAmount);
              const variantOptions = productType?.attributes.filter(
                (attribute) => attribute.variant,
              );
              const variantLabel = variantOptions
                ?.map((attribute) =>
                  field.attributeValues[attribute.key]
                    ? `${attribute.label}: ${field.attributeValues[attribute.key]}`
                    : false,
                )
                .filter(Boolean)
                .join(' | ');

              return index + 8 === step ? (
                <section key={index} className="space-y-4">
                  <h3 className="text-sm font-semibold text-muted-foreground">
                    {variantLabel || `واریانت شماره ${(index + 1).toLocaleString('fa-IR')}`}
                  </h3>
                  <Separator />
                  <VariantFull
                    PRICE_MODEL_OPTIONS={model.PRICE_MODEL_OPTIONS}
                    UNIT_OPTIONS={UNIT_OPTIONS as any}
                    basePrice={variantBasePrice}
                    discountedPrice={variantDiscountedPrice}
                    hasOfferPreview={variantHasOffer}
                    index={index}
                    variantAttributes={variantAttributes}
                    offerEnabled={field.offerEnabled}
                    onDelete={() => remove(index)}
                    minimized
                  />
                </section>
              ) : null;
            })}
          </div>
        </div>

        <footer className="flex shrink-0 items-center gap-3 border-t px-4 py-3 sm:px-6">
          {step > 1 ? (
            <Button
              type="button"
              variant="outline"
              onClick={() => setStep((current) => current - 1)}
            >
              <ChevronRight className="size-4" aria-hidden="true" />
              قبلی
            </Button>
          ) : null}
          <div className="flex-1" />
          <Button type="button" onClick={() => setStep((current) => current + 1)}>
            بعدی
            <ChevronLeft className="size-4" aria-hidden="true" />
          </Button>
        </footer>
      </DialogContent>
    </Dialog>,
    document.body,
  );
}
