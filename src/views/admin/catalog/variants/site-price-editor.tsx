'use client';

import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PRICEABLE_SITES } from '@/catalog/site-labels';
import { formatJalali } from '@/lib/jalali';

import GroupedNumberField from './grouped-number-field';
import type { SitePrice } from './type';

/** The value shown for a site: its own entry, else the shared base value. */
function valueForSite(
  sitePrices: SitePrice[] | undefined,
  siteKey: string,
  field: 'amount' | 'offer',
  fallback: number,
  displayDiscount = false,
): { value: number; inherited: boolean } {
  const entry = sitePrices?.find((item) => item?.site === siteKey);
  if (!entry) return { value: fallback, inherited: true };
  if (field === 'amount') {
    return Number.isFinite(entry.amount)
      ? { value: entry.amount, inherited: false }
      : { value: fallback, inherited: true };
  }
  const offer = Number(entry?.offer?.amount);
  if (entry) {
    const base = Number(entry.amount ?? fallback) || 0;
    return {
      value:
        Number.isFinite(offer) && offer > 0
          ? displayDiscount
            ? offer
            : Math.max(0, base - offer)
          : 0,
      inherited: false,
    };
  }
  return { value: fallback, inherited: true };
}

/**
 * One input per storefront, stacked inside a single table cell.
 *
 * Each storefront can keep an independent price. A site with no entry of its
 * own shows the shared base price; typing there creates its own price entry.
 */
export default function SitePriceEditor({
  sitePrices,
  fallback,
  field,
  onCommit,
  displayDiscount = false,
}: {
  sitePrices?: SitePrice[];
  /** Base value used for any site without its own entry. */
  fallback: number;
  field: 'amount' | 'offer';
  displayDiscount?: boolean;
  onCommit: (siteKey: string, value: number) => void;
}) {
  return (
    <div className="min-w-0 w-full space-y-1.5">
      {PRICEABLE_SITES.map((site) => {
        const entry = sitePrices?.find((item) => item?.site === site.key);
        const { value, inherited } = valueForSite(
          sitePrices,
          site.key,
          field,
          fallback,
          displayDiscount,
        );
        const baseAmount = Number(entry?.amount ?? fallback) || 0;
        const discountAmount =
          field === 'offer' && Number(value) > 0
            ? displayDiscount
              ? Number(value)
              : Math.max(0, baseAmount - Number(value))
            : 0;
        const finalAmount = Math.max(0, baseAmount - discountAmount);
        const discountPercent =
          baseAmount > 0 && discountAmount > 0
            ? Math.round((discountAmount / baseAmount) * 100)
            : 0;
        const siteTone = site.key.includes('saraye') ? 'border-success/40' : 'border-secondary/40';
        const hint = inherited
          ? `${site.label}: قیمت اختصاصی ندارد و از قیمت پایه استفاده می‌کند`
          : `${site.label}: قیمت اختصاصی`;

        return (
          <div
            key={site.key}
            className={`min-w-0 space-y-1.5 rounded-lg border px-3 py-1.5 ${inherited ? 'border-border bg-muted/40' : `${siteTone} bg-card`}`}
          >
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <span
                title={hint}
                className={`min-w-16 shrink-0 text-[11px] ${inherited ? 'text-muted-foreground/70' : 'text-muted-foreground'}`}
              >
                {site.label}
              </span>
              <GroupedNumberField
                key={`${field}-${site.key}-${value}`}
                defaultValue={value}
                maxWidth={132}
                min={0}
                onCommit={(next) =>
                  onCommit(
                    site.key,
                    field === 'offer' && !displayDiscount
                      ? Math.max(0, baseAmount - Number(next || 0))
                      : next,
                  )
                }
              />
              {field === 'offer' ? (
                <>
                  <div className="w-[118px] shrink-0 space-y-0.5">
                    <Label htmlFor={`discount-amount-${site.key}`} className="text-[10px]">
                      مبلغ تخفیف
                    </Label>
                    <Input
                      id={`discount-amount-${site.key}`}
                      key={`amount-${site.key}-${discountAmount}`}
                      type="number"
                      aria-label={`مبلغ تخفیف ${site.label}`}
                      defaultValue={discountAmount || ''}
                      min={0}
                      max={baseAmount}
                      step={1}
                      inputMode="numeric"
                      className="h-9 text-xs"
                      onBlur={(event) => {
                        const amount = Math.min(
                          baseAmount,
                          Math.max(0, Number(event.target.value) || 0),
                        );
                        onCommit(site.key, Math.round(amount));
                      }}
                    />
                  </div>
                  <div className="w-[78px] shrink-0 space-y-0.5">
                    <Label htmlFor={`discount-percent-${site.key}`} className="text-[10px]">
                      درصد
                    </Label>
                    <Input
                      id={`discount-percent-${site.key}`}
                      key={`percent-${site.key}-${discountPercent}`}
                      type="number"
                      aria-label={`درصد تخفیف ${site.label}`}
                      defaultValue={discountPercent || ''}
                      min={0}
                      max={99}
                      step={1}
                      inputMode="numeric"
                      className="h-9 text-xs"
                      onBlur={(event) => {
                        const percent = Math.min(99, Math.max(0, Number(event.target.value) || 0));
                        onCommit(site.key, Math.round((baseAmount * percent) / 100));
                      }}
                    />
                  </div>
                </>
              ) : null}
            </div>
            {field === 'offer' && discountAmount > 0 ? (
              <p className="w-full text-right text-xs font-bold leading-relaxed text-warning">
                {displayDiscount ? 'مبلغ تخفیف' : 'قیمت اصلی'}:{' '}
                {displayDiscount
                  ? discountAmount.toLocaleString('fa-IR')
                  : baseAmount.toLocaleString('fa-IR')}{' '}
                تومان، قیمت نهایی: {finalAmount.toLocaleString('fa-IR')} تومان ({discountPercent}٪)
              </p>
            ) : null}
            {field === 'offer' && entry?.offer && (entry.offer.startsAt || entry.offer.endsAt) ? (
              <p className="w-full text-right text-[11px] leading-relaxed text-muted-foreground">
                بازه: {formatJalali(entry.offer.startsAt, { time: true }) || '—'} تا{' '}
                {formatJalali(entry.offer.endsAt, { time: true }) || '—'}
              </p>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

/** Read-only final selling price per storefront, after an active offer. */
export function SiteFinalPriceView({
  sitePrices,
  fallback,
}: {
  sitePrices?: SitePrice[];
  fallback: number;
}) {
  const now = Date.now();
  return (
    <div className="min-w-0 w-full space-y-1.5">
      {PRICEABLE_SITES.map((site) => {
        const entry = sitePrices?.find((item) => item?.site === site.key);
        const base = Number(entry?.amount ?? fallback) || 0;
        const offer = Number(entry?.offer?.amount) || 0;
        const starts = entry?.offer?.startsAt
          ? new Date(entry.offer.startsAt).getTime()
          : -Infinity;
        const ends = entry?.offer?.endsAt ? new Date(entry.offer.endsAt).getTime() : Infinity;
        const active = offer > 0 && offer < base && now >= starts && now <= ends;
        const final = active ? base - offer : base;
        return (
          <div
            key={site.key}
            className={`flex items-center justify-between rounded-lg border px-3 py-2 ${active ? 'border-warning/40' : 'border-border'}`}
          >
            <span className="text-xs text-muted-foreground">{site.label}</span>
            <span
              className={`text-sm font-extrabold ${active ? 'text-warning' : 'text-foreground'}`}
            >
              {final.toLocaleString('fa-IR')} تومان
            </span>
          </div>
        );
      })}
    </div>
  );
}

/** Read-only discount amount derived from each site's stored offer. */
export function SiteDiscountAmountView({
  sitePrices,
  fallback,
}: {
  sitePrices?: SitePrice[];
  fallback: number;
}) {
  return (
    <div className="min-w-0 w-full space-y-1.5">
      {PRICEABLE_SITES.map((site) => {
        const entry = sitePrices?.find((item) => item?.site === site.key);
        const amount = Number(entry?.offer?.amount ?? (entry ? 0 : fallback)) || 0;
        return (
          <div
            key={site.key}
            className={`flex items-center justify-between rounded-lg border px-3 py-2 ${amount > 0 ? 'border-warning/40' : 'border-border'}`}
          >
            <span className="text-xs text-muted-foreground">{site.label}</span>
            <span
              className={`text-sm font-extrabold ${amount > 0 ? 'text-warning' : 'text-muted-foreground'}`}
            >
              {amount.toLocaleString('fa-IR')} تومان
            </span>
          </div>
        );
      })}
    </div>
  );
}
