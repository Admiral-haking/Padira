'use client';

import Image from 'next/image';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  MapPin,
  ShoppingBag,
  Tag,
  Trash2,
  Truck,
} from 'lucide-react';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import CartLineItem from './CartLineItem';
import OfferInput from './OfferInput';
import CarrierSelect from './CarrierSelect';
import AddressForm from './AddressForm';
import CartSummary from './CartSummary';
import { UPSELL_FALLBACK_IMAGE, formatPrice } from './cart-page-helpers';
import { CheckoutProgressNav } from './CheckoutProgressNav';
import { CheckoutStatusChip } from './CheckoutStatusChip';
import { CartPaymentContext } from './CartPaymentContext';
import { CheckoutPageHeader } from './CheckoutPageHeader';
import { SavedCartLines } from './SavedCartLines';
import { CartEmptyState } from './CartEmptyState';

import type { useCartPageContentController } from './CartPageContent.cart-page-content-controller';

type Model = ReturnType<typeof useCartPageContentController>;

export function renderCartPageContent(model: Model) {
  const {
    lines,
    availability,
    savedLines,
    clear,
    upsellProducts,
    isUpsellLoading,
    carouselRef,
    recentlyAddedId,
    handleUpsellClick,
    scrollCarousel,
    steps,
    activeStep,
    setActiveStep,
    showCart,
    showAddress,
    showPayment,
    hasAddressSnapshot,
    hasTransportSelection,
    addressSummary,
    shippingSummary,
    renderStepper,
    stepMessage,
  } = model;
  const pageTitle = ['سبد خرید', 'آدرس و ارسال', 'پرداخت'][activeStep] ?? 'سبد خرید';
  const pageHint = [
    'اقلام و تعداد را بررسی کنید.',
    'آدرس و روش ارسال را مشخص کنید.',
    'روش پرداخت را انتخاب و سفارش را نهایی کنید.',
  ][activeStep];

  return (
    <div className="mx-auto w-full max-w-6xl px-3 sm:px-4">
      <div className="relative py-3 md:py-5">
        <CheckoutPageHeader title={pageTitle} hint={pageHint} />
        <CheckoutProgressNav steps={steps} activeStep={activeStep} onSelect={setActiveStep} />

        <div className="grid items-start gap-3 md:grid-cols-12">
          {showCart ? (
            <div className="space-y-3 md:col-span-8">
              <Card className="gap-0 rounded-2xl p-3 shadow-none sm:p-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                        <ShoppingBag className="size-4" aria-hidden="true" />
                      </span>
                      <h2 className="text-base font-extrabold">اقلام سبد</h2>
                      {lines.length > 0 ? (
                        <Badge variant="secondary" className="rounded-lg">
                          {lines.length} مورد
                        </Badge>
                      ) : null}
                    </div>
                    {lines.length > 0 ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        title="خالی کردن سبد"
                        onClick={() => {
                          if (window.confirm('همه کالاهای سبد خرید حذف شوند؟')) clear();
                        }}
                        aria-label="خالی کردن سبد خرید"
                        className="shrink-0 text-destructive hover:bg-destructive/10 hover:text-destructive"
                      >
                        <Trash2 className="size-4" aria-hidden="true" />
                      </Button>
                    ) : null}
                  </div>

                  <Separator className="hidden opacity-70 sm:block" />
                  <p className="hidden text-xs text-muted-foreground sm:block">
                    فقط تعداد و گزینه‌های ضروری را نهایی کنید.
                  </p>

                  {lines.length === 0 ? (
                    <CartEmptyState />
                  ) : (
                    <div className="space-y-2">
                      {lines.map((line) => (
                        <CartLineItem
                          key={line.variantId}
                          line={line}
                          availability={availability.get(line.variantId)}
                        />
                      ))}
                    </div>
                  )}
                </div>
              </Card>

              <SavedCartLines lines={savedLines} />

              {isUpsellLoading || upsellProducts.length > 0 ? (
                <Accordion
                  type="single"
                  collapsible
                  className="rounded-2xl border border-border bg-muted/20"
                >
                  <AccordionItem value="complementary-products" className="border-0">
                    <div className="flex items-center gap-1 px-2 sm:px-3">
                      <AccordionTrigger className="min-w-0 flex-1 py-3 text-right hover:no-underline">
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-extrabold">خریدهای مکمل</span>
                          <span className="mt-1 block text-xs font-normal text-muted-foreground">
                            اختیاری است؛ فقط در صورت نیاز اضافه کنید.
                          </span>
                        </span>
                      </AccordionTrigger>
                      <div dir="ltr" className="flex shrink-0 gap-1">
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          onClick={() => scrollCarousel(-1)}
                          aria-label="اسکرول به عقب"
                          className="size-9 rounded-lg bg-card"
                        >
                          <ChevronRight className="size-4" aria-hidden="true" />
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          onClick={() => scrollCarousel(1)}
                          aria-label="اسکرول به جلو"
                          className="size-9 rounded-lg bg-card"
                        >
                          <ChevronLeft className="size-4" aria-hidden="true" />
                        </Button>
                      </div>
                    </div>
                    <AccordionContent className="px-3 pb-3">
                      <div
                        ref={carouselRef}
                        dir="ltr"
                        className="flex snap-x snap-proximity gap-2 overflow-x-auto scroll-smooth px-1 py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                      >
                        {isUpsellLoading && upsellProducts.length === 0
                          ? Array.from({ length: 4 }, (_, index) => (
                              <Skeleton
                                key={'upsell-skeleton-' + index}
                                className="h-[198px] w-[160px] flex-none rounded-2xl"
                              />
                            ))
                          : upsellProducts.map((product) => {
                              const isRecentlyAdded = recentlyAddedId === product.line.variantId;
                              return (
                                <button
                                  key={product.line.variantId}
                                  type="button"
                                  dir="rtl"
                                  disabled={!product.inStock}
                                  onClick={() => handleUpsellClick(product)}
                                  aria-label={'افزودن ' + product.title + ' به سبد'}
                                  className={cn(
                                    'relative flex w-[132px] flex-none snap-start flex-col items-stretch overflow-hidden rounded-xl border bg-card text-right transition duration-200 sm:w-[156px]',
                                    product.inStock
                                      ? 'cursor-pointer hover:-translate-y-0.5 hover:shadow-md'
                                      : 'cursor-not-allowed opacity-75',
                                    isRecentlyAdded ? 'border-primary' : 'border-border',
                                  )}
                                >
                                  {isRecentlyAdded ? (
                                    <Badge className="absolute left-2 top-2 z-10 rounded-lg">
                                      افزوده شد
                                    </Badge>
                                  ) : null}
                                  <div className="relative aspect-square w-full overflow-hidden bg-muted/40">
                                    <Image
                                      alt={product.title}
                                      src={product.imageUrl ?? UPSELL_FALLBACK_IMAGE}
                                      fill
                                      sizes="(max-width: 640px) 132px, 156px"
                                      unoptimized
                                      className={cn(
                                        'object-contain transition-transform duration-300',
                                        !product.inStock && 'grayscale',
                                      )}
                                    />
                                    {!product.inStock ? (
                                      <div className="absolute inset-0 grid place-items-center bg-black/45 text-sm font-bold text-white">
                                        ناموجود
                                      </div>
                                    ) : null}
                                  </div>
                                  <span className="flex w-full flex-col gap-1 p-2">
                                    <span className="line-clamp-1 text-xs font-bold text-foreground">
                                      {product.title}
                                    </span>
                                    <span className="flex flex-wrap items-baseline gap-2">
                                      {typeof product.originalPrice === 'number' &&
                                      product.originalPrice > product.finalPrice ? (
                                        <span className="text-[11px] text-muted-foreground line-through">
                                          {formatPrice(product.originalPrice)}
                                        </span>
                                      ) : null}
                                      <span className="text-sm font-extrabold">
                                        {formatPrice(product.finalPrice)}
                                      </span>
                                    </span>
                                    {typeof product.discountPercent === 'number' &&
                                    product.discountPercent > 0 ? (
                                      <Badge
                                        variant="secondary"
                                        className="w-fit rounded-md bg-emerald-600/10 text-emerald-700 dark:text-emerald-400"
                                      >
                                        {product.discountPercent}% تخفیف
                                      </Badge>
                                    ) : null}
                                    <span
                                      className={cn(
                                        'text-xs font-bold',
                                        product.inStock ? 'text-primary' : 'text-muted-foreground',
                                      )}
                                    >
                                      {product.inStock ? 'افزودن سریع' : 'محصول ناموجود است'}
                                    </span>
                                  </span>
                                </button>
                              );
                            })}
                      </div>
                    </AccordionContent>
                  </AccordionItem>
                </Accordion>
              ) : null}
            </div>
          ) : null}

          {showAddress ? (
            <div className="md:col-span-8">
              <Card className="gap-3 rounded-2xl p-3 shadow-none sm:p-4">
                <section className="rounded-xl border border-border bg-background p-3">
                  <div className="mb-3 flex items-center gap-2">
                    <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                      <MapPin className="size-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <h2 className="text-base font-extrabold">اطلاعات تحویل</h2>
                      <p className="hidden text-xs text-muted-foreground sm:block">
                        گیرنده، شهر و نشانی دقیق سفارش
                      </p>
                    </div>
                    <CheckoutStatusChip complete={hasAddressSnapshot} />
                  </div>
                  <AddressForm />
                </section>

                <section
                  className={cn(
                    'rounded-xl border bg-background p-3',
                    hasTransportSelection
                      ? 'border-emerald-600/40 bg-emerald-600/[0.035]'
                      : 'border-border',
                  )}
                >
                  <div className="mb-3 flex items-center gap-2">
                    <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-emerald-600/10 text-emerald-700 dark:text-emerald-400">
                      <Truck className="size-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <h2 className="text-base font-extrabold">روش و هزینه ارسال</h2>
                      <p className="hidden text-xs text-muted-foreground sm:block">
                        روش حمل و زمان پرداخت هزینه ارسال را مشخص کنید
                      </p>
                    </div>
                    <CheckoutStatusChip
                      complete={hasTransportSelection}
                      completeLabel="انتخاب شده"
                      pendingLabel="انتخاب نشده"
                    />
                  </div>
                  <CarrierSelect />
                </section>
              </Card>
            </div>
          ) : null}

          {showPayment ? (
            <CartPaymentContext
              addressSummary={addressSummary}
              shippingSummary={shippingSummary}
              onEditShipping={() => setActiveStep(1)}
            />
          ) : null}

          <div
            className={cn(
              'md:sticky md:top-6 md:z-10',
              activeStep === 2 ? 'md:col-span-8' : 'md:col-span-4',
              'col-span-12',
            )}
          >
            <Card className="gap-3 rounded-2xl p-3 shadow-none sm:p-4">
              {activeStep === 2 ? (
                <Accordion
                  type="single"
                  collapsible
                  className="rounded-xl border border-border bg-muted/20"
                >
                  <AccordionItem value="offer-code" className="border-0">
                    <AccordionTrigger className="px-3 py-3 text-right hover:no-underline">
                      <span className="flex flex-1 items-center gap-2">
                        <Tag className="size-4 text-primary" aria-hidden="true" />
                        <span className="text-sm font-extrabold">کد تخفیف</span>
                      </span>
                    </AccordionTrigger>
                    <AccordionContent className="px-3 pb-3">
                      <OfferInput />
                    </AccordionContent>
                  </AccordionItem>
                </Accordion>
              ) : null}
              {stepMessage ? (
                <Alert className="border-amber-500/30 bg-amber-500/10 text-amber-950 dark:text-amber-200">
                  {stepMessage}
                </Alert>
              ) : null}
              <CartSummary show={activeStep === 2} action={renderStepper} />
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
