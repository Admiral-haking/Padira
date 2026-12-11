'use client';

import { useId } from 'react';
import Image from 'next/image';
import { toast } from 'sonner';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';
import JalaliDateField from '@/components/jalali-date-field';
import { fa, parseLocalizedNumber } from './marketplace-controls';
import type { PanelMeta, Service } from './marketplace-controls';

import type { useServiceRowController } from './marketplace-controls.service-row-controller';

type Model = ReturnType<typeof useServiceRowController>;

const ACCENT_CLASSES: Record<
  PanelMeta['color'],
  { panel: string; icon: string; button: string; heading: string; progress: string }
> = {
  error: {
    panel: 'border-destructive/35 bg-destructive/5',
    icon: 'bg-destructive/10 text-destructive',
    button: 'bg-destructive text-destructive-foreground hover:bg-destructive/90',
    heading: 'border-destructive/30 border-s-destructive bg-destructive/5',
    progress: 'bg-destructive',
  },
  warning: {
    panel: 'border-amber-500/35 bg-amber-500/5',
    icon: 'bg-amber-500/10 text-amber-800',
    button: 'bg-amber-600 text-white hover:bg-amber-700',
    heading: 'border-amber-500/30 border-s-amber-500 bg-amber-500/5',
    progress: 'bg-amber-500',
  },
  success: {
    panel: 'border-emerald-500/35 bg-emerald-500/5',
    icon: 'bg-emerald-500/10 text-emerald-800',
    button: 'bg-emerald-600 text-white hover:bg-emerald-700',
    heading: 'border-emerald-500/30 border-s-emerald-500 bg-emerald-500/5',
    progress: 'bg-emerald-500',
  },
};

function EditableInput({
  label,
  value,
  onValueChange,
  onBlur,
  disabled,
  inputMode = 'numeric',
  min,
  max,
  step,
  helperText,
  title,
  className,
}: {
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  onBlur?: () => void;
  disabled?: boolean;
  inputMode?: 'numeric' | 'decimal';
  min?: number;
  max?: number;
  step?: number;
  helperText?: string;
  title?: string;
  className?: string;
}) {
  const id = useId();

  return (
    <div className={cn('flex min-w-0 flex-1 flex-col gap-1', className)} title={title}>
      <Label htmlFor={id} className="text-xs font-medium text-muted-foreground">
        {label}
      </Label>
      <Input
        id={id}
        type="text"
        dir="ltr"
        inputMode={inputMode}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onValueChange(event.target.value)}
        onBlur={onBlur}
        disabled={disabled}
        className="h-9 text-left tabular-nums"
      />
      {helperText ? (
        <span className="text-[11px] leading-4 text-muted-foreground">{helperText}</span>
      ) : null}
    </div>
  );
}

function SectionHeading({
  children,
  color,
  className,
}: {
  children: string;
  color: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'inline-flex w-full items-center rounded-md border-s-[3px] px-3 py-1.5 text-xs font-extrabold text-muted-foreground',
        color,
        className,
      )}
    >
      {children}
    </div>
  );
}

export function renderServiceRow(model: Model) {
  const {
    service,
    label,
    icon,
    color,
    vendorId,
    supportsActive,
    supportsDiscount,
    supportsDiscountTime,
    stockLimitMax,
    priceVal,
    setPriceVal,
    stockVal,
    setStockVal,
    discountVal,
    setDiscountVal,
    discountPercentVal,
    setDiscountPercentVal,
    startVal,
    setStartVal,
    endVal,
    setEndVal,
    busy,
    savedPrice,
    savedStock,
    active,
    toggleActive,
    send,
  } = model;
  const accentClasses = ACCENT_CLASSES[color];
  const discountBasePrice = parseLocalizedNumber(priceVal, savedPrice) || savedPrice || 0;
  const formatPlainNumber = (value: unknown) => {
    const parsed = parseLocalizedNumber(value, NaN);
    return Number.isFinite(parsed) ? Math.max(0, Math.floor(parsed)).toLocaleString('en-US') : '';
  };
  const parseFormNumber = (value: unknown, fallback = 0) =>
    Math.max(0, Math.floor(parseLocalizedNumber(value, fallback) || 0));

  function applyDiscountPercentInput(value: string) {
    setDiscountPercentVal(value);
    const percent = parseLocalizedNumber(value, NaN);
    if (Number.isFinite(percent) && percent > 0 && percent < 100 && discountBasePrice > 0) {
      setDiscountVal(String(Math.max(0, Math.floor((discountBasePrice * (100 - percent)) / 100))));
    }
  }

  function applyDiscountPriceInput(value: string) {
    setDiscountVal(value);
    const discountPrice = parseLocalizedNumber(value, NaN);
    if (
      Number.isFinite(discountPrice) &&
      discountPrice > 0 &&
      discountBasePrice > 0 &&
      discountPrice < discountBasePrice
    ) {
      const percent = Math.round((1 - discountPrice / discountBasePrice) * 100);
      setDiscountPercentVal(String(percent));
    }
  }

  const discountPrice = parseLocalizedNumber(discountVal, 0);
  const discountPercent = parseLocalizedNumber(discountPercentVal, 0);
  const activeId = `marketplace-active-${service}-${vendorId}`;

  return (
    <section
      className={cn(
        'relative min-w-0 rounded-xl border p-4 transition-opacity md:p-5',
        accentClasses.panel,
        supportsActive && !active && 'opacity-70',
      )}
    >
      {busy ? (
        <div
          role="progressbar"
          aria-label="در حال ذخیره"
          className="absolute inset-x-0 top-0 h-[3px] overflow-hidden rounded-t-xl bg-muted"
        >
          <div className={cn('h-full w-1/3 animate-pulse', accentClasses.progress)} />
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        <div
          className={cn('grid size-9 shrink-0 place-items-center rounded-lg', accentClasses.icon)}
        >
          <Image src={icon} width={22} height={22} alt={label} className="rounded" />
        </div>
        <div className="min-w-[120px] flex-[1_1_160px]">
          <p className="text-sm font-extrabold">{label}</p>
          <p className="text-xs text-muted-foreground">شعبه {vendorId}</p>
        </div>

        <div className="flex min-w-0 flex-[1_1_260px] flex-wrap items-center gap-2 md:justify-end">
          <Badge
            variant="outline"
            className="max-w-full whitespace-normal border-primary/30 text-foreground"
          >
            {fa(savedPrice)} تومان
          </Badge>
          <Badge
            variant={savedStock > 0 ? 'secondary' : 'outline'}
            className={cn(
              'max-w-full whitespace-normal',
              savedStock > 0 && 'border-emerald-500/30 bg-emerald-500/10 text-emerald-800',
            )}
          >
            {fa(savedStock)} عدد
          </Badge>
          {service === 'dgk' && discountVal && discountPrice > 0 ? (
            <Badge variant="secondary" className="max-w-full whitespace-normal">
              تخفیف {fa(discountPrice)} ت{discountPercentVal ? ` (${fa(discountPercent)}٪)` : ''}
            </Badge>
          ) : null}
          {supportsActive ? (
            <Badge
              variant={active ? 'secondary' : 'outline'}
              className={cn(
                'max-w-full whitespace-normal',
                active && 'border-emerald-500/30 bg-emerald-500/10 text-emerald-800',
              )}
            >
              {active ? 'فعال' : 'غیرفعال'}
            </Badge>
          ) : null}
        </div>
      </div>

      <Separator className="my-4" />

      <SectionHeading color={accentClasses.heading} className="mb-3">
        اطلاعات پایهٔ پلتفرم
      </SectionHeading>
      <div className="grid min-w-0 grid-cols-1 items-end gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-2 md:flex-row md:items-end">
          <EditableInput
            label="قیمت اصلی (تومان)"
            title="قیمت اصلی / خط‌خوردهٔ این مارکت‌پلیس (قبل از تخفیف)"
            value={priceVal}
            onValueChange={setPriceVal}
            onBlur={() => setPriceVal(formatPlainNumber(priceVal))}
            disabled={busy}
            className="w-full md:w-[180px]"
          />
          <Button
            type="button"
            size="sm"
            className={cn('h-9 shrink-0 whitespace-nowrap px-3', accentClasses.button)}
            disabled={busy}
            onClick={() => send({ price: parseFormNumber(priceVal) })}
          >
            ذخیره قیمت پلتفرم
          </Button>
        </div>

        <div className="flex min-w-0 flex-col gap-2 md:flex-row md:items-end">
          <EditableInput
            label="موجودی"
            value={stockVal}
            onValueChange={setStockVal}
            onBlur={() => setStockVal(formatPlainNumber(stockVal))}
            disabled={busy}
            min={0}
            step={1}
            helperText={
              stockLimitMax !== undefined
                ? `سقف موجودی: ${stockLimitMax.toLocaleString('fa-IR')}`
                : undefined
            }
            className="w-full md:w-32"
          />
          <Button
            type="button"
            size="sm"
            className={cn('h-9 shrink-0 whitespace-nowrap px-3', accentClasses.button)}
            disabled={busy}
            onClick={() => send({ stock: parseFormNumber(stockVal) })}
          >
            ذخیره موجودی
          </Button>
        </div>

        {supportsActive ? (
          <div className="flex min-h-9 items-center justify-between gap-3 rounded-md border bg-background/70 px-3 lg:justify-start">
            <Label htmlFor={activeId} className="text-sm text-muted-foreground">
              {active ? 'فعال' : 'غیرفعال'}
            </Label>
            <Switch
              id={activeId}
              checked={active}
              disabled={busy}
              aria-label={`${label}: وضعیت فروش`}
              onChange={(event) => toggleActive(event.target.checked)}
            />
          </div>
        ) : null}
      </div>

      {supportsDiscount ? (
        <div className="mt-4 grid grid-cols-1 items-end gap-3 border-t border-border pt-4 sm:grid-cols-2 xl:grid-cols-5">
          <SectionHeading color={accentClasses.heading} className="col-span-full">
            تخفیف و زمان‌بندی
          </SectionHeading>
          <EditableInput
            label="قیمت با تخفیف (تومان)"
            title="قیمت فروش با تخفیف (کمتر از قیمت اصلی)"
            value={discountVal}
            onValueChange={applyDiscountPriceInput}
            onBlur={() => setDiscountVal(formatPlainNumber(discountVal))}
            disabled={busy}
            helperText={
              discountBasePrice > 0
                ? `قیمت اصلی: ${discountBasePrice.toLocaleString('fa-IR')} تومان`
                : undefined
            }
            className="w-full"
          />
          <EditableInput
            label="درصد تخفیف"
            title="درصد تخفیف؛ اگر قیمت با تخفیف خالی باشد، از روی قیمت اصلی محاسبه می‌شود"
            value={discountPercentVal}
            onValueChange={applyDiscountPercentInput}
            onBlur={() => {
              const percent = parseLocalizedNumber(discountPercentVal, NaN);
              setDiscountPercentVal(
                Number.isFinite(percent) ? String(Math.max(0, Math.min(99, percent))) : '',
              );
            }}
            disabled={busy}
            inputMode="decimal"
            min={1}
            max={99}
            helperText="با وارد کردن درصد، قیمت پر می‌شود"
            className="w-full"
          />
          {supportsDiscountTime ? (
            <>
              <JalaliDateField
                size="small"
                label="شروع"
                withTime
                value={startVal}
                onChange={setStartVal}
                disabled={busy}
                className="w-full max-w-[210px]"
              />
              <JalaliDateField
                size="small"
                label="پایان"
                withTime
                value={endVal}
                onChange={setEndVal}
                disabled={busy}
                className="w-full max-w-[210px]"
              />
            </>
          ) : null}
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            className="h-9 w-full whitespace-nowrap border-amber-500 px-3 text-amber-800 hover:bg-amber-50 xl:w-auto"
            onClick={() => {
              const nextDiscountPrice = discountVal.trim()
                ? parseLocalizedNumber(discountVal, NaN)
                : undefined;
              const nextDiscountPercent = discountPercentVal.trim()
                ? parseLocalizedNumber(discountPercentVal, NaN)
                : undefined;
              if (nextDiscountPrice !== undefined && !Number.isFinite(nextDiscountPrice)) {
                toast.error('قیمت تخفیف معتبر نیست');
                return;
              }
              if (nextDiscountPercent !== undefined && !Number.isFinite(nextDiscountPercent)) {
                toast.error('درصد تخفیف معتبر نیست');
                return;
              }
              if (nextDiscountPrice === undefined && nextDiscountPercent === undefined) {
                toast.error('قیمت یا درصد تخفیف را وارد کنید');
                return;
              }
              send({
                basePrice: discountBasePrice,
                discountPrice: nextDiscountPrice,
                discountPercent: nextDiscountPercent,
                discountStart: startVal || undefined,
                discountEnd: endVal || undefined,
              });
            }}
          >
            ذخیره تخفیف
          </Button>
        </div>
      ) : null}
    </section>
  );
}
