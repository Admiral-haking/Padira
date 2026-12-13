'use client';

import { CheckCircle2, CreditCard, LoaderCircle, LockKeyhole } from 'lucide-react';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { cn } from '@/lib/utils';
import { formatToman } from './cart-summary-helpers';
import { getPaymentGatewayBrand } from './payment-gateway-brand';
import { Line } from './CartSummary';
import type { PaymentGateway } from './cart-summary-helpers';
import type { useCartSummaryController } from './CartSummary.cart-summary-controller';

type Model = ReturnType<typeof useCartSummaryController>;

export function renderCartSummary(model: Model) {
  const {
    show,
    action,
    lines,
    state,
    checkoutError,
    stockIssues,
    isCheckoutPending,
    isRedirectPending,
    isAuthGatePending,
    selectedGateway,
    selectGateway,
    totals,
    handleCheckout,
    checkoutDisabled,
    checkoutDisabledReason,
    paymentOptions,
    shippingDisplay,
    etaLabel,
    isGuestMode,
  } = model;
  const selectedPayment = paymentOptions.find((option) => option.value === selectedGateway);
  const checkoutLabel = isRedirectPending
    ? 'در حال اتصال به درگاه'
    : isGuestMode
      ? 'ورود و ادامه پرداخت'
      : selectedPayment
        ? 'پرداخت با ' + selectedPayment.title
        : 'ادامه پرداخت';
  const busy = isCheckoutPending || isRedirectPending || isAuthGatePending;
  const checkoutSpinner = busy ? (
    <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
  ) : null;
  const gatewayBrand = getPaymentGatewayBrand(selectedGateway);

  return (
    <div className={cn('p-3 md:p-4', show ? 'pb-40 md:pb-4' : 'pb-3')}>
      {isCheckoutPending || isRedirectPending ? (
        <div
          role="status"
          aria-live="polite"
          className="fixed inset-0 z-[110] grid place-items-center bg-black/45 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-[430px] rounded-2xl border border-border bg-card p-5 text-center shadow-2xl sm:p-6">
            <div className="flex items-center justify-center gap-3">
              <span
                aria-hidden="true"
                className="grid size-12 shrink-0 place-items-center rounded-xl text-lg font-black"
                style={{ backgroundColor: gatewayBrand.tint, color: gatewayBrand.color }}
              >
                {gatewayBrand.mark}
              </span>
              <div className="min-w-0 text-right">
                <h2 className="text-lg font-black">ورود به {gatewayBrand.label}</h2>
                <p className="mt-1 text-xs text-muted-foreground">پرداخت امن و رمزگذاری‌شده</p>
              </div>
            </div>

            <div className="mt-5 space-y-3">
              <div
                className="h-1.5 overflow-hidden rounded-full"
                style={{ backgroundColor: gatewayBrand.tint }}
              >
                <div
                  className="h-full rounded-full transition-[width] duration-500"
                  style={{
                    width: isRedirectPending ? '86%' : '42%',
                    backgroundColor: gatewayBrand.color,
                  }}
                />
              </div>
              <div className="flex items-center justify-center gap-2">
                <LoaderCircle
                  className="size-4 animate-spin"
                  style={{ color: gatewayBrand.color }}
                  aria-hidden="true"
                />
                <p className="font-bold">
                  {isRedirectPending
                    ? 'در حال انتقال به درگاه پرداخت...'
                    : 'در حال آماده‌سازی امن پرداخت...'}
                </p>
              </div>
              <p className="text-xs text-muted-foreground">
                این صفحه را نبندید و دکمه پرداخت را دوباره نزنید.
              </p>
            </div>
          </div>
        </div>
      ) : null}

      <header className="mb-3 flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
            <CreditCard className="size-4" aria-hidden="true" />
          </span>
          <h2 className="truncate text-lg font-black">{show ? 'پرداخت سفارش' : 'جمع سفارش'}</h2>
        </div>
        <span className="shrink-0 text-xs text-muted-foreground">{lines.length} کالا</span>
      </header>

      <Accordion
        type="single"
        collapsible
        className="mb-2 rounded-xl border border-border bg-card sm:hidden"
      >
        <AccordionItem value="order-details" className="border-0">
          <AccordionTrigger className="px-3 py-3 text-right hover:no-underline">
            <span className="flex flex-1 items-center justify-between gap-3">
              <span className="font-bold">مشاهده جزئیات سفارش</span>
              <span className="text-xs text-muted-foreground">{lines.length} کالا</span>
            </span>
          </AccordionTrigger>
          <AccordionContent className="px-3 pb-3">
            <div className="space-y-2">
              <Line
                label="جمع کالاها"
                value={formatToman(totals.subtotal + totals.discountTotal)}
              />
              <Line
                label="تخفیف"
                value={
                  totals.discountTotal > 0
                    ? '-' + formatToman(totals.discountTotal)
                    : formatToman(0)
                }
              />
              <Line label="هزینه ارسال" value={shippingDisplay} />
            </div>
          </AccordionContent>
        </AccordionItem>
      </Accordion>

      <div className="hidden space-y-3 rounded-xl border border-border bg-muted/30 p-4 sm:block">
        <Line label="جمع کالاها" value={formatToman(totals.subtotal + totals.discountTotal)} />
        <Line
          label="تخفیف"
          value={
            totals.discountTotal > 0 ? '-' + formatToman(totals.discountTotal) : formatToman(0)
          }
        />
        <Line label="هزینه ارسال" value={shippingDisplay} />
      </div>
      {etaLabel ? (
        <p className="mt-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
          {etaLabel}
        </p>
      ) : null}

      <Separator className="my-3 opacity-70 sm:my-4" />

      <div className="flex items-center justify-between gap-2 rounded-xl border border-primary/20 bg-primary/5 p-3">
        <span className="text-sm font-extrabold">قابل پرداخت</span>
        <span className="whitespace-nowrap text-lg font-black text-primary sm:text-2xl">
          {formatToman(totals.grandTotal)}
        </span>
      </div>

      {!show ? <div className="my-3 flex items-center gap-2">{action}</div> : null}

      {!show ? (
        <Alert className="border-primary/20 bg-primary/5 py-2 text-xs leading-6">
          <p>پرداخت بعد از تکمیل آدرس و روش ارسال فعال می‌شود.</p>
          {paymentOptions.length > 0 ? (
            <p className="mt-1 font-extrabold">
              درگاه‌های فعال: {paymentOptions.map((option) => option.title).join('، ')}
            </p>
          ) : null}
        </Alert>
      ) : null}

      {show ? (
        <section className="my-3 space-y-3">
          <div>
            <h3 className="text-base font-black">
              {paymentOptions.length > 1 ? 'درگاه پرداخت را انتخاب کنید' : 'درگاه پرداخت'}
            </h3>
            {paymentOptions.length > 1 ? (
              <p className="mt-1 text-sm text-muted-foreground">
                روش دلخواه را انتخاب کنید؛ سپس دکمه پرداخت را بزنید.
              </p>
            ) : null}
          </div>

          {paymentOptions.length === 0 ? (
            <Alert
              role="alert"
              className="border-amber-500/30 bg-amber-500/10 text-amber-900 dark:text-amber-200"
            >
              در حال حاضر هیچ درگاه پرداخت آنلاینی برای این سفارش فعال نیست.
            </Alert>
          ) : paymentOptions.length === 1 && selectedPayment ? (
            <div className="flex min-h-14 items-center gap-3 rounded-xl border border-emerald-600/40 bg-emerald-600/5 p-3">
              <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-lg border border-border bg-background">
                {selectedPayment.icon}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-extrabold">{selectedPayment.title}</span>
                <span className="mt-0.5 block text-xs text-muted-foreground">
                  روش پرداخت فعال سفارش
                </span>
              </span>
              <CheckCircle2 className="size-5 shrink-0 text-emerald-600" aria-hidden="true" />
            </div>
          ) : (
            <RadioGroup
              value={selectedGateway}
              name="payment-method"
              onValueChange={(value) => selectGateway(value as PaymentGateway)}
              aria-label="روش پرداخت"
              className="grid gap-2 sm:grid-cols-2"
            >
              {paymentOptions.map((option) => {
                const disabled = isCheckoutPending || isRedirectPending || option.disabled;
                return (
                  <div key={option.value} className="relative">
                    <RadioGroupItem
                      id={'payment-' + option.value}
                      value={option.value}
                      disabled={disabled}
                      className="peer sr-only"
                    />
                    <label
                      htmlFor={'payment-' + option.value}
                      className={cn(
                        'flex min-h-[60px] cursor-pointer items-center gap-3 rounded-xl border border-border bg-card px-3 py-2 text-right transition-colors hover:border-primary/60 peer-checked:border-primary peer-checked:bg-primary/5 peer-focus-visible:ring-2 peer-focus-visible:ring-ring/50 peer-disabled:cursor-not-allowed peer-disabled:opacity-60',
                      )}
                    >
                      <span
                        className="relative z-10 grid size-11 shrink-0 place-items-center overflow-hidden rounded-lg border border-border bg-background"
                        style={{ color: option.accent }}
                      >
                        {option.icon}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-bold">{option.title}</span>
                        {option.subtitle ? (
                          <span className="mt-0.5 block truncate text-xs leading-5 text-muted-foreground">
                            {option.subtitle}
                          </span>
                        ) : null}
                      </span>
                      <CheckCircle2
                        className={cn(
                          'size-5 shrink-0',
                          selectedGateway === option.value
                            ? 'text-emerald-600'
                            : 'text-muted-foreground/30',
                        )}
                        aria-hidden="true"
                      />
                    </label>
                  </div>
                );
              })}
            </RadioGroup>
          )}

          {checkoutError ? (
            <Alert role="alert" className="border-destructive/30 bg-destructive/5 py-2">
              <p className="font-bold">{checkoutError}</p>
              {stockIssues.length > 1 ? (
                <ul className="mt-2 list-inside list-disc space-y-1 pr-2 text-xs leading-6">
                  {stockIssues.map((issue) => (
                    <li key={issue.variantId}>{issue.message}</li>
                  ))}
                </ul>
              ) : null}
            </Alert>
          ) : null}

          <Button
            type="button"
            onClick={() => handleCheckout(selectedGateway)}
            disabled={checkoutDisabled}
            className="mt-1 hidden min-h-12 w-full rounded-xl text-base font-extrabold shadow-md shadow-primary/10 sm:flex"
          >
            {checkoutSpinner}
            {checkoutLabel}
          </Button>
          {checkoutDisabled && checkoutDisabledReason ? (
            <p className="text-center text-xs text-muted-foreground">{checkoutDisabledReason}</p>
          ) : null}

          <div className="flex items-center justify-center gap-2 px-2 text-center">
            <LockKeyhole
              className="size-3.5 text-emerald-700 dark:text-emerald-400"
              aria-hidden="true"
            />
            <span className="text-xs text-muted-foreground">پرداخت امن از طریق درگاه رسمی</span>
          </div>

          <div className="flex items-center justify-center">{action}</div>
        </section>
      ) : null}

      {show ? (
        <div className="fixed inset-x-0 bottom-[calc(56px_+_env(safe-area-inset-bottom))] z-50 border-t border-border bg-background/95 px-3 pb-3 pt-2 shadow-[0_-2px_10px_rgba(0,0,0,0.07)] backdrop-blur-xl sm:hidden">
          <div className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <span className="block text-xs text-muted-foreground">قابل پرداخت</span>
              <span className="block truncate text-base font-black leading-6 text-primary">
                {formatToman(totals.grandTotal)}
              </span>
            </div>
            <Button
              type="button"
              onClick={() => handleCheckout(selectedGateway)}
              disabled={checkoutDisabled}
              className="min-h-12 flex-1 whitespace-nowrap rounded-xl px-3 font-black"
            >
              {checkoutSpinner}
              {checkoutLabel}
            </Button>
          </div>
          {checkoutDisabled && checkoutDisabledReason ? (
            <p className="mt-2 text-center text-xs leading-6 text-muted-foreground">
              {checkoutDisabledReason}
            </p>
          ) : null}
        </div>
      ) : null}

      {state.offerCode ? (
        <p className="mt-2 text-xs text-muted-foreground">کد تخفیف واردشده: {state.offerCode}</p>
      ) : null}
    </div>
  );
}
