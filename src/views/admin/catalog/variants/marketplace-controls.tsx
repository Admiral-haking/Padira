'use client';
import { useServiceRowController } from './marketplace-controls.service-row-controller';
import { renderServiceRow } from './marketplace-controls.service-row-view';

import { useState } from 'react';
import Image from 'next/image';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { toEnglishDigits } from '@/lib/jalali';
import { toMarketplaceStockQuantity } from '@/lib/inventory-state';
import { getServiceStockState } from '@/lib/inventory-comparison-state';
import {
  getStockMismatchDetails,
  formatStockMismatchDetail,
  type StockMismatchDetail,
} from './variant-stock-mismatch';

import digikala from '@/layout/assets/digikala.jpeg';
import snapp from '@/layout/assets/snapp.jpg';
import basalaam from '@/layout/assets/basalaam.png';
import type { VariantResponse } from './type';
import type { MarketplaceConnectionStatus } from '@/services/catalog/marketplace-connection-state';

export type Service = 'dgk' | 'snp' | 'bsl';

export const fa = (n: number) => Number(n || 0).toLocaleString('fa-IR');

export function parseLocalizedNumber(value: unknown, fallback = 0) {
  const normalized = toEnglishDigits(String(value ?? ''))
    .replace(/[,\s٬،]/g, '')
    .trim();
  if (!normalized) return fallback;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export type PanelMeta = {
  service: Service;
  label: string;
  icon: typeof digikala;
  color: 'warning' | 'error' | 'success';
};

export const PANELS: PanelMeta[] = [
  { service: 'dgk', label: 'دیجی‌کالا', icon: digikala, color: 'error' },
  { service: 'snp', label: 'اسنپ‌شاپ', icon: snapp, color: 'warning' },
  { service: 'bsl', label: 'باسلام', icon: basalaam, color: 'success' },
];

const CONNECTION_STATUS_LABELS: Record<MarketplaceConnectionStatus, string> = {
  connected: 'متصل؛ snapshot تازه',
  stale: 'متصل؛ نیازمند تازه‌سازی',
  partial: 'اتصال ناقص',
  needs_review: 'نیازمند بررسی اتصال',
  not_connected: 'بدون اتصال ثبت‌شده',
  unknown: 'وضعیت نامشخص',
};

function connectionBadgeClasses(status: MarketplaceConnectionStatus) {
  if (status === 'connected') return 'border-emerald-500/35 bg-emerald-500/10 text-emerald-800';
  if (status === 'stale' || status === 'partial') {
    return 'border-amber-500/35 bg-amber-500/10 text-amber-800';
  }
  if (status === 'needs_review') {
    return 'border-destructive/30 bg-destructive/5 text-destructive';
  }
  return 'border-border text-muted-foreground';
}

function formatSnapshotTime(value?: string) {
  if (!value) return 'زمان snapshot ثبت نشده';
  const date = new Date(value);
  return Number.isFinite(date.getTime())
    ? `آخرین خوانش دیتابیس: ${date.toLocaleString('fa-IR')}`
    : 'زمان snapshot نامعتبر است';
}

type MarketplaceRow = PanelMeta & {
  mismatch?: StockMismatchDetail;
  key: string;
  stableId: string;
  vendorId: string;
  barcode?: string;
  dgkVariantId?: number;
  price: number;
  quantity: number;
  specialPrice?: number;
  referencePrice?: number;
  digikalaReservation?: number;
  sellerReservation?: number;
  active?: boolean;
  archived?: boolean;
};

function buildMarketplaceRows(variant: VariantResponse): MarketplaceRow[] {
  const mismatches = getStockMismatchDetails(variant);
  return PANELS.flatMap((p) => {
    const items =
      p.service === 'dgk'
        ? (variant.dgk ?? []).map((d) => ({
            vendorId: d.vendorId,
            barcode: d.barcode,
            dgkVariantId: d.dgkVariantId,
            stableId: String(d._id || d.dgkVariantId),
            price: d.price,
            quantity: d.quantity,
            discountPrice: d.promotionPrice,
            specialPrice: d.promotionPrice,
            referencePrice: d.referencePrice,
            digikalaReservation: d.digikalaReservation,
            sellerReservation: d.sellerReservation,
            active: d.active,
            archived: d.archived,
          }))
        : p.service === 'snp'
          ? (variant.snp ?? []).map((s) => ({
              vendorId: s.vendorId,
              barcode: s.barcode,
              stableId: String(s._id || s.snpProductId),
              price: s.price,
              quantity: s.quantity,
              discountPrice: s.specialPrice,
              specialPrice: s.specialPrice,
              referencePrice: undefined,
              digikalaReservation: undefined,
              sellerReservation: undefined,
              active: s.active,
              archived: s.archived,
            }))
          : (variant.bsl ?? []).map((b) => ({
              vendorId: b.vendorId,
              barcode: b.barcode,
              stableId: String(b._id || b.bslVariantId),
              price: b.price,
              quantity: b.quantity,
              discountPrice: b.specialPrice,
              specialPrice: b.specialPrice,
              referencePrice: undefined,
              digikalaReservation: undefined,
              sellerReservation: undefined,
              active: b.active,
              archived: b.archived,
            }));
    return items.map((it, rowIndex) => ({
      ...p,
      ...it,
      mismatch: mismatches.find(
        (detail) => detail.service === p.label && detail.rowIndex === rowIndex,
      ),
      key: `${p.service}-${it.vendorId}-${it.stableId}`,
    }));
  });
}

function MarketplaceBadgeRow({
  row,
  sitePrice,
  siteStock,
}: {
  row: MarketplaceRow;
  sitePrice: number;
  siteStock: number;
}) {
  const inactive = row.active === false || row.archived === true;
  const effectiveQuantity = inactive ? 0 : Number(row.quantity || 0);
  const priceDrift = Number(row.price) !== sitePrice;
  const discountPercent =
    row.referencePrice && row.referencePrice > row.price
      ? Math.round((1 - row.price / row.referencePrice) * 100)
      : row.specialPrice && row.specialPrice < row.price
        ? Math.round((1 - row.specialPrice / row.price) * 100)
        : 0;
  const referencePrice =
    row.referencePrice ??
    (row.specialPrice && row.specialPrice > 0 && row.specialPrice < row.price
      ? row.price
      : undefined);
  // A reserved digikala branch is consistent in EITHER state: still listing the
  // reserved units (available + reserved) or having pulled them (available).
  const reserved =
    Math.max(0, Number(row.digikalaReservation) || 0) +
    Math.max(0, Number(row.sellerReservation) || 0);
  const stockState = getServiceStockState({
    quantity: effectiveQuantity,
    availableQuantity: siteStock,
    reservationQuantity: reserved,
  });
  const listedStock = stockState.listedQuantity;
  const stockDrift = Boolean(row.mismatch);
  const remainingAfterReservation = Math.max(0, effectiveQuantity - reserved);
  const reservedLabel = inactive
    ? 'غیرفعال — موجودی ۰'
    : reserved > 0
      ? `رزرو ${fa(reserved)} — باقی‌مانده قابل فروش ${fa(remainingAfterReservation)}`
      : `باقی‌مانده قابل فروش ${fa(effectiveQuantity)}`;
  const reservationExplained = reserved > 0 && !stockDrift;
  const stockTitle = stockDrift
    ? formatStockMismatchDetail(row.mismatch!)
    : reservationExplained
      ? `رزرو ${fa(reserved)} — دو مقدار قابل قبول: ${fa(siteStock)} (کسر شده) یا ${fa(listedStock)} (هنوز لحاظ شده)`
      : 'برابر با سایت';
  const accentTone =
    row.color === 'error'
      ? 'border-destructive/30 bg-destructive/5 text-destructive'
      : row.color === 'warning'
        ? 'border-amber-500/30 bg-amber-500/5 text-amber-800'
        : 'border-emerald-500/30 bg-emerald-500/5 text-emerald-800';
  const driftTone = 'border-amber-500/40 bg-amber-500/10 text-amber-800';
  const stockTone = stockDrift
    ? driftTone
    : reservationExplained
      ? 'border-sky-500/35 bg-sky-500/10 text-sky-800'
      : effectiveQuantity > 0
        ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-800'
        : 'border-border text-muted-foreground';

  return (
    <div
      key={row.key}
      role="listitem"
      aria-label={`${row.label} شعبه ${row.vendorId}: قیمت ${fa(row.price)} تومان، موجودی ${fa(effectiveQuantity)}${inactive ? '، غیرفعال' : priceDrift || stockDrift ? '، مغایرت با سایت' : ''}`}
      className={cn(
        'flex w-full min-w-0 flex-wrap items-center gap-2 rounded-md border bg-card px-2 py-1.5',
        priceDrift || stockDrift ? driftTone : accentTone,
      )}
    >
      <Image src={row.icon} width={18} height={18} alt={row.label} className="shrink-0 rounded" />
      <span
        title={`${row.label} — شعبه ${row.vendorId}`}
        className="min-w-0 break-all text-xs font-bold"
      >
        {row.vendorId}
      </span>
      <span className="basis-full" aria-hidden="true" />
      <Badge
        variant="outline"
        title={priceDrift ? `قیمت سایت: ${fa(sitePrice)} ت — مغایرت` : 'قیمت اصلی'}
        className={cn(
          'max-w-full whitespace-normal',
          priceDrift ? driftTone : 'border-primary/30 text-foreground',
        )}
      >
        {fa(row.price)} ت
      </Badge>
      {row.specialPrice && row.specialPrice > 0 && row.specialPrice < Number(row.price) ? (
        <Badge
          title="قیمت با تخفیف فعلی این پلتفرم"
          variant="secondary"
          className="max-w-full whitespace-normal"
        >
          با تخفیف {fa(row.specialPrice)} ت
        </Badge>
      ) : null}
      {referencePrice !== undefined && discountPercent > 0 ? (
        <Badge
          variant="outline"
          title="قیمت مرجع پیش از تخفیف این پنل"
          className="max-w-full whitespace-normal border-sky-500/35 bg-sky-500/5 text-sky-800"
        >
          مرجع {fa(referencePrice)} ت
        </Badge>
      ) : null}
      {discountPercent > 0 ? (
        <Badge
          variant="secondary"
          title="درصد تخفیف فعلی دیجی‌کالا نسبت به قیمت مرجع"
          className="max-w-full whitespace-normal"
        >
          {fa(discountPercent)}٪ تخفیف
        </Badge>
      ) : null}
      <Badge
        variant="outline"
        title={stockTitle}
        className={cn('max-w-full whitespace-normal', stockTone)}
      >
        {reservedLabel}
      </Badge>
      {row.digikalaReservation || row.sellerReservation ? (
        <Badge
          variant="outline"
          title={`رزرو دیجی‌کالا: ${fa(row.digikalaReservation || 0)} — رزرو فروشنده: ${fa(row.sellerReservation || 0)} (فقط نمایش)`}
          className="max-w-full whitespace-normal border-sky-500/35 bg-sky-500/5 text-sky-800"
        >
          رزرو {fa(reserved)} | باقی‌مانده قابل‌فروش {fa(remainingAfterReservation)}
        </Badge>
      ) : null}
    </div>
  );
}

/**
 * Full per-panel view of every marketplace a variant is linked to. Each
 * connected panel (every branch of Digikala / Snapp / Basalam) is shown on its
 * own row with the panel icon + branch name + its price (تومان) + stock — nothing
 * collapsed, so a variant on several panels shows all of them with full values.
 */
export function MarketplaceBadges({ variant }: { variant: VariantResponse }) {
  const rows = buildMarketplaceRows(variant);
  const connectionStates = variant.marketplaceConnection;

  if (!rows.length) {
    return (
      <div className="flex flex-wrap gap-2">
        <Badge
          variant="outline"
          aria-label="به هیچ مارکت‌پلیسی در دیتابیس متصل نیست"
          className="whitespace-normal"
        >
          بدون اتصال ثبت‌شده در دیتابیس
        </Badge>
        {connectionStates
          ? PANELS.map((panel) => {
              const state = connectionStates[panel.service];
              return (
                <Badge
                  key={panel.service}
                  variant="outline"
                  title={`${CONNECTION_STATUS_LABELS[state.status]} — ${formatSnapshotTime(state.lastSyncedAt)}`}
                  className={cn('whitespace-normal', connectionBadgeClasses(state.status))}
                >
                  {panel.label}: {CONNECTION_STATUS_LABELS[state.status]}
                </Badge>
              );
            })
          : null}
      </div>
    );
  }

  // Site truth, to flag where a platform's cached price/stock has drifted.
  const sitePrice = Math.floor(Number(variant.price?.amount ?? 0)) || 0;
  const siteStock = toMarketplaceStockQuantity(variant.inventory?.quantity);

  return (
    <div
      role="list"
      aria-label="وضعیت مارکت‌پلیس‌ها"
      className="flex w-full min-w-0 flex-col gap-2"
    >
      {connectionStates ? (
        <div className="flex flex-wrap gap-2" aria-label="وضعیت snapshot دیتابیس" role="group">
          {PANELS.map((panel) => {
            const state = connectionStates[panel.service];
            return (
              <Badge
                key={panel.service}
                variant="outline"
                title={`${CONNECTION_STATUS_LABELS[state.status]} — ${formatSnapshotTime(state.lastSyncedAt)}`}
                className={cn('whitespace-normal', connectionBadgeClasses(state.status))}
              >
                {panel.label}: {CONNECTION_STATUS_LABELS[state.status]}
              </Badge>
            );
          })}
        </div>
      ) : null}
      {rows.map((row) => (
        <MarketplaceBadgeRow key={row.key} row={row} sitePrice={sitePrice} siteStock={siteStock} />
      ))}
    </div>
  );
}

/** One editable marketplace link (price / stock / sellable state). */
function ServiceRow({
  service,
  label,
  icon,
  color,
  vendorId,
  barcode,
  dgkVariantId,
  price,
  quantity,
  discountPrice,
  active,
  supportsActive,
  supportsDiscount,
  supportsDiscountTime,
  stockLimitMax,
  onUpdated,
}: {
  service: Service;
  label: string;
  icon: typeof digikala;
  color: PanelMeta['color'];
  vendorId: string;
  barcode: string;
  dgkVariantId?: number;
  price: number;
  quantity: number;
  discountPrice?: number;
  active?: boolean;
  supportsActive: boolean;
  supportsDiscount: boolean;
  supportsDiscountTime: boolean;
  stockLimitMax?: number;
  onUpdated?: (patch: { price?: number; stock?: number; active?: boolean }) => void;
}) {
  const model = useServiceRowController({
    service,
    label,
    icon,
    color,
    vendorId,
    barcode,
    dgkVariantId,
    price,
    quantity,
    discountPrice,
    active,
    supportsActive,
    supportsDiscount,
    supportsDiscountTime,
    stockLimitMax,
    onUpdated,
  });
  return renderServiceRow(model);
}

/**
 * Per-variant marketplace control panel: lists every connected marketplace link
 * (Digikala / Snapp / Basalam) and lets the admin set price, stock and (Digikala)
 * active status INDEPENDENTLY per marketplace — unlike the row's site fields,
 * which sync one value to all.
 */
export default function MarketplaceControls({
  variant,
  onUpdated,
}: {
  variant: VariantResponse;
  /** Notified after a successful per-marketplace push so the parent can refresh. */
  onUpdated?: (
    service: Service,
    vendorId: string,
    barcode: string,
    patch: { price?: number; stock?: number; active?: boolean },
  ) => void;
}) {
  const [selectedVendors, setSelectedVendors] = useState<Partial<Record<Service, string>>>({});
  // Push with each marketplace record's OWN barcode — not the site variant's.
  // Links can be matched by variantId (after a catalog re-import the barcodes can
  // differ), and the per-service push helpers resolve the record by
  // { vendorId, barcode }. Using the site barcode would miss those records and
  // silently update nothing.
  const groups: {
    service: Service;
    label: string;
    icon: typeof digikala;
    color: PanelMeta['color'];
    items: {
      vendorId: string;
      barcode: string;
      stableId: string;
      price: number;
      referencePrice?: number;
      quantity: number;
      discountPrice?: number;
      active?: boolean;
      dgkVariantId?: number;
    }[];
    supportsActive: boolean;
    supportsDiscount: boolean;
    supportsDiscountTime: boolean;
  }[] = [
    {
      service: 'dgk',
      label: 'دیجی‌کالا',
      icon: digikala,
      color: 'error',
      supportsActive: true,
      supportsDiscount: true,
      supportsDiscountTime: true,
      items: (variant.dgk ?? []).map((d) => ({
        vendorId: d.vendorId,
        barcode: d.barcode,
        stableId: String(d._id || d.dgkVariantId),
        price: d.price,
        referencePrice: d.referencePrice,
        quantity: d.quantity,
        discountPrice: d.promotionPrice,
        active: d.active,
        dgkVariantId: d.dgkVariantId,
      })),
    },
    {
      service: 'snp',
      label: 'اسنپ‌شاپ',
      icon: snapp,
      color: 'warning',
      // Snapp models sellability through stock in this panel: zero stops the
      // listing and a positive safe stock makes it sellable again.
      supportsActive: true,
      supportsDiscount: true,
      supportsDiscountTime: true,
      items: (variant.snp ?? []).map((s) => ({
        vendorId: s.vendorId,
        barcode: s.barcode,
        stableId: String(s._id || s.snpProductId),
        price: s.price,
        quantity: s.quantity,
        discountPrice: s.specialPrice,
        active: s.active ?? s.quantity > 0,
      })),
    },
    {
      service: 'bsl',
      label: 'باسلام',
      icon: basalaam,
      color: 'success',
      // Basalam also has no separate activation request in this adapter; the
      // same stock-based control is explicit in the UI instead of silently
      // ignoring an activation click.
      supportsActive: true,
      supportsDiscount: true,
      supportsDiscountTime: false,
      items: (variant.bsl ?? []).map((b) => ({
        vendorId: b.vendorId,
        barcode: b.barcode,
        stableId: String(b._id || b.bslVariantId),
        price: b.price,
        quantity: b.quantity,
        discountPrice: b.specialPrice,
        active: b.active ?? b.quantity > 0,
      })),
    },
  ];

  const hasAny = groups.some((g) => g.items.length > 0);
  if (!hasAny) {
    return (
      <p className="text-xs leading-5 text-muted-foreground">
        این واریانت به هیچ مارکت‌پلیسی متصل نیست.
      </p>
    );
  }

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <p className="break-words text-xs leading-5 text-muted-foreground">
        کنترل جداگانهٔ قیمت / موجودی / وضعیت برای هر مارکت‌پلیس (مستقل از قیمت سایت)
      </p>
      <div className="grid min-w-0 grid-cols-1 items-start gap-3 xl:grid-cols-2">
        {groups.map((g) => {
          const vendors = Array.from(new Set(g.items.map((it) => it.vendorId)));
          const selectedVendor = selectedVendors[g.service] ?? vendors[0];
          const visibleItems = g.items.filter((it) => it.vendorId === selectedVendor);
          return (
            <section key={g.service} className="grid min-w-0 gap-3 rounded-lg border p-3">
              <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-center gap-2">
                  <Image src={g.icon} width={22} height={22} alt="" className="shrink-0 rounded" />
                  <h3 className="min-w-0 text-sm font-extrabold">{g.label}</h3>
                  <Badge variant="outline" className="shrink-0">
                    {fa(vendors.length)} غرفه
                  </Badge>
                </div>
                <div className="flex w-full flex-col gap-1 sm:w-[190px] sm:max-w-[250px]">
                  <Label
                    htmlFor={`marketplace-vendor-${g.service}`}
                    className="text-xs text-muted-foreground"
                  >
                    غرفه
                  </Label>
                  <Select
                    value={selectedVendor ?? ''}
                    onValueChange={(value) =>
                      setSelectedVendors((prev) => ({ ...prev, [g.service]: value }))
                    }
                    className="w-full"
                  >
                    <SelectTrigger
                      id={`marketplace-vendor-${g.service}`}
                      aria-label="غرفه"
                      className="h-9"
                    >
                      <SelectValue placeholder="انتخاب غرفه">
                        {selectedVendor || 'انتخاب غرفه'}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {vendors.map((vendor) => (
                        <SelectItem key={vendor} value={vendor}>
                          {vendor}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              {visibleItems.map((it) => {
                const usedBarcode = it.barcode || variant.barcode;
                const stableKey = `${g.service}-${it.vendorId}-${it.stableId}`;
                return (
                  <ServiceRow
                    key={stableKey}
                    service={g.service}
                    label={g.label}
                    icon={g.icon}
                    color={g.color}
                    vendorId={it.vendorId}
                    barcode={usedBarcode}
                    dgkVariantId={it.dgkVariantId}
                    price={g.service === 'dgk' ? (it.referencePrice ?? it.price) : it.price}
                    quantity={it.quantity}
                    discountPrice={it.discountPrice}
                    active={it.active}
                    supportsActive={g.supportsActive}
                    supportsDiscount={g.supportsDiscount}
                    supportsDiscountTime={g.supportsDiscountTime}
                    stockLimitMax={variant.holooStockLimit?.max}
                    onUpdated={(patch) => onUpdated?.(g.service, it.vendorId, usedBarcode, patch)}
                  />
                );
              })}
            </section>
          );
        })}
      </div>
      {(variant.dgk?.length ?? 0) > 0 && (
        <p className="break-words text-xs leading-5 text-muted-foreground">
          تخفیف دیجی‌کالا با Smart Discount ثبت می‌شود؛ اگر شناسه تنوع دیجی‌کالا در اتصال موجود
          نباشد، سیستم به کاهش قیمت فروش برمی‌گردد.
        </p>
      )}
    </div>
  );
}
