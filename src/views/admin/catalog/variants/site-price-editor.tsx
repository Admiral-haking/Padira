'use client';

import { Stack, TextField, Tooltip, Typography } from '@mui/material';

import { PRICEABLE_SITES } from '@/catalog/site-labels';
import GroupedNumberField from './grouped-number-field';
import type { SitePrice } from './type';
import { formatJalali } from '@/lib/jalali';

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
 * پادیرا and پادیرا share this catalog but price it independently, so every
 * variant needs both numbers. A site with no entry of its own shows the shared base
 * price greyed out — typing there creates its entry, which is exactly the "start
 * from the current price, then diverge" flow operators expect.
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
    <Stack spacing={0.5} sx={{ minWidth: 0, width: '100%' }}>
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
        return (
          <Stack
            key={site.key}
            direction="column"
            alignItems="stretch"
            spacing={0.5}
            sx={{
              minWidth: 0,
              px: 0.75,
              py: 0.35,
              border: '1px solid',
              borderColor: inherited
                ? 'divider'
                : site.key.includes('saraye')
                  ? 'success.light'
                  : 'secondary.light',
              borderRadius: 1.25,
              bgcolor: inherited ? 'action.hover' : 'background.paper',
            }}
          >
            <Stack
              direction="row"
              alignItems="center"
              spacing={0.75}
              flexWrap="wrap"
              sx={{ minWidth: 0 }}
            >
              <Tooltip
                title={
                  inherited
                    ? `${site.label}: قیمت اختصاصی ندارد و از قیمت پایه استفاده می‌کند`
                    : `${site.label}: قیمت اختصاصی`
                }
              >
                <Typography
                  variant="caption"
                  sx={{
                    minWidth: 64,
                    flexShrink: 0,
                    fontSize: 11,
                    color: inherited ? 'text.disabled' : 'text.secondary',
                  }}
                >
                  {site.label}
                </Typography>
              </Tooltip>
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
                  <TextField
                    key={`amount-${site.key}-${discountAmount}`}
                    size="small"
                    type="number"
                    label="مبلغ تخفیف"
                    defaultValue={discountAmount || ''}
                    inputProps={{ min: 0, max: baseAmount, step: 1 }}
                    sx={{ width: 118 }}
                    onBlur={(event) => {
                      const amount = Math.min(
                        baseAmount,
                        Math.max(0, Number(event.target.value) || 0),
                      );
                      onCommit(site.key, Math.round(amount));
                    }}
                  />
                  <TextField
                    key={`percent-${site.key}-${discountPercent}`}
                    size="small"
                    type="number"
                    label="درصد"
                    defaultValue={discountPercent || ''}
                    inputProps={{ min: 0, max: 99, step: 1 }}
                    sx={{ width: 78 }}
                    onBlur={(event) => {
                      const percent = Math.min(99, Math.max(0, Number(event.target.value) || 0));
                      onCommit(site.key, Math.round((baseAmount * percent) / 100));
                    }}
                  />
                </>
              ) : null}
            </Stack>
            {field === 'offer' && discountAmount > 0 ? (
              <Typography
                variant="body2"
                color="warning.main"
                sx={{
                  width: '100%',
                  fontSize: 12,
                  lineHeight: 1.8,
                  fontWeight: 700,
                  whiteSpace: 'normal',
                  direction: 'rtl',
                  textAlign: 'right',
                }}
              >
                {displayDiscount ? 'مبلغ تخفیف' : 'قیمت اصلی'}:{' '}
                {displayDiscount
                  ? discountAmount.toLocaleString('fa-IR')
                  : baseAmount.toLocaleString('fa-IR')}{' '}
                تومان، قیمت نهایی: {finalAmount.toLocaleString('fa-IR')} تومان ({discountPercent}٪)
              </Typography>
            ) : null}
            {field === 'offer' && entry?.offer && (entry.offer.startsAt || entry.offer.endsAt) ? (
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{
                  width: '100%',
                  fontSize: 11,
                  lineHeight: 1.7,
                  whiteSpace: 'normal',
                  direction: 'rtl',
                  textAlign: 'right',
                }}
              >
                بازه: {formatJalali(entry.offer.startsAt, { time: true }) || '—'}
                {' تا '}
                {formatJalali(entry.offer.endsAt, { time: true }) || '—'}
              </Typography>
            ) : null}
          </Stack>
        );
      })}
    </Stack>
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
    <Stack spacing={0.5} sx={{ minWidth: 0, width: '100%' }}>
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
          <Stack
            key={site.key}
            direction="row"
            justifyContent="space-between"
            alignItems="center"
            sx={{
              px: 0.75,
              py: 0.55,
              border: '1px solid',
              borderColor: active ? 'warning.light' : 'divider',
              borderRadius: 1.25,
            }}
          >
            <Typography variant="caption" color="text.secondary">
              {site.label}
            </Typography>
            <Typography
              variant="body2"
              fontWeight={800}
              color={active ? 'warning.dark' : 'text.primary'}
            >
              {final.toLocaleString('fa-IR')} تومان
            </Typography>
          </Stack>
        );
      })}
    </Stack>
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
    <Stack spacing={0.5} sx={{ minWidth: 0, width: '100%' }}>
      {PRICEABLE_SITES.map((site) => {
        const entry = sitePrices?.find((item) => item?.site === site.key);
        const amount = Number(entry?.offer?.amount ?? (entry ? 0 : fallback)) || 0;
        return (
          <Stack
            key={site.key}
            direction="row"
            justifyContent="space-between"
            alignItems="center"
            sx={{
              px: 0.75,
              py: 0.55,
              border: '1px solid',
              borderColor: amount > 0 ? 'warning.light' : 'divider',
              borderRadius: 1.25,
            }}
          >
            <Typography variant="caption" color="text.secondary">
              {site.label}
            </Typography>
            <Typography
              variant="body2"
              fontWeight={800}
              color={amount > 0 ? 'warning.dark' : 'text.secondary'}
            >
              {amount.toLocaleString('fa-IR')} تومان
            </Typography>
          </Stack>
        );
      })}
    </Stack>
  );
}
