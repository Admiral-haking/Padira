'use client';
import { useServiceRowController } from './marketplace-controls.service-row-controller';
import { renderServiceRow } from './marketplace-controls.service-row-view';

import { useState } from 'react';
import {
  Box,
  Button,
  Chip,
  Divider,
  MenuItem,
  FormControlLabel,
  LinearProgress,
  Paper,
  Stack,
  Switch,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import Image from 'next/image';
import { toast } from 'sonner';
import { PATCH } from '@/services/http/client';
import JalaliDateField from '@/components/jalali-date-field';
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

function connectionChipColor(status: MarketplaceConnectionStatus) {
  if (status === 'connected') return 'success' as const;
  if (status === 'stale' || status === 'partial') return 'warning' as const;
  if (status === 'needs_review') return 'error' as const;
  return 'default' as const;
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

  return (
    <Stack
      key={row.key}
      role="listitem"
      aria-label={`${row.label} شعبه ${row.vendorId}: قیمت ${fa(row.price)} تومان، موجودی ${fa(effectiveQuantity)}${inactive ? '، غیرفعال' : priceDrift || stockDrift ? '، مغایرت با سایت' : ''}`}
      direction="row"
      alignItems="center"
      gap={0.5}
      sx={{
        px: 0.75,
        py: 0.4,
        borderRadius: 1,
        border: 1,
        borderColor: priceDrift || stockDrift ? 'warning.main' : `${row.color}.light`,
        bgcolor: 'background.paper',
        flexWrap: 'wrap',
        minWidth: 0,
        width: '100%',
      }}
    >
      <Box
        component={Image}
        src={row.icon}
        width={18}
        height={18}
        alt={row.label}
        style={{ borderRadius: 4, flexShrink: 0 }}
      />
      <Tooltip title={`${row.label} — شعبه ${row.vendorId}`}>
        <Typography
          variant="caption"
          fontWeight={700}
          sx={{ minWidth: 0, overflowWrap: 'anywhere', whiteSpace: 'normal' }}
        >
          {row.vendorId}
        </Typography>
      </Tooltip>
      <Box sx={{ flexBasis: '100%', height: 0 }} aria-hidden />
      <Tooltip title={priceDrift ? `قیمت سایت: ${fa(sitePrice)} ت — مغایرت` : 'قیمت اصلی'}>
        <Chip
          size="small"
          variant="outlined"
          color={priceDrift ? 'warning' : 'primary'}
          sx={{ height: 'auto', minHeight: 20, '& .MuiChip-label': { whiteSpace: 'normal' } }}
          label={`${fa(row.price)} ت`}
        />
      </Tooltip>
      {row.specialPrice && row.specialPrice > 0 && row.specialPrice < Number(row.price) ? (
        <Tooltip title="قیمت با تخفیف فعلی این پلتفرم">
          <Chip
            size="small"
            color="secondary"
            sx={{ height: 'auto', minHeight: 20, '& .MuiChip-label': { whiteSpace: 'normal' } }}
            label={`با تخفیف ${fa(row.specialPrice)} ت`}
          />
        </Tooltip>
      ) : null}
      {referencePrice !== undefined && discountPercent > 0 && (
        <Tooltip title="قیمت مرجع پیش از تخفیف این پنل">
          <Chip
            size="small"
            variant="outlined"
            color="info"
            sx={{ height: 'auto', minHeight: 20, '& .MuiChip-label': { whiteSpace: 'normal' } }}
            label={`مرجع ${fa(referencePrice)} ت`}
          />
        </Tooltip>
      )}
      {discountPercent > 0 && (
        <Tooltip title="درصد تخفیف فعلی دیجی‌کالا نسبت به قیمت مرجع">
          <Chip
            size="small"
            color="secondary"
            sx={{ height: 'auto', minHeight: 20, '& .MuiChip-label': { whiteSpace: 'normal' } }}
            label={`${fa(discountPercent)}٪ تخفیف`}
          />
        </Tooltip>
      )}
      <Tooltip title={stockTitle}>
        <Chip
          size="small"
          color={
            stockDrift
              ? 'warning'
              : reservationExplained
                ? 'info'
                : effectiveQuantity > 0
                  ? 'success'
                  : 'default'
          }
          sx={{ height: 'auto', minHeight: 20, '& .MuiChip-label': { whiteSpace: 'normal' } }}
          label={reservedLabel}
        />
      </Tooltip>
      {row.digikalaReservation || row.sellerReservation ? (
        <Tooltip
          title={`رزرو دیجی‌کالا: ${fa(row.digikalaReservation || 0)} — رزرو فروشنده: ${fa(row.sellerReservation || 0)} (فقط نمایش)`}
        >
          <Chip
            size="small"
            variant="outlined"
            color="info"
            sx={{ height: 'auto', minHeight: 20, '& .MuiChip-label': { whiteSpace: 'normal' } }}
            label={`رزرو ${fa(reserved)} | باقی‌مانده قابل‌فروش ${fa(remainingAfterReservation)}`}
          />
        </Tooltip>
      ) : null}
    </Stack>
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
      <Stack direction="row" gap={0.5} flexWrap="wrap">
        <Chip
          size="small"
          variant="outlined"
          label="بدون اتصال ثبت‌شده در دیتابیس"
          color="default"
          aria-label="به هیچ مارکت‌پلیسی در دیتابیس متصل نیست"
        />
        {connectionStates
          ? PANELS.map((panel) => {
              const state = connectionStates[panel.service];
              return (
                <Tooltip
                  key={panel.service}
                  title={`${CONNECTION_STATUS_LABELS[state.status]} — ${formatSnapshotTime(state.lastSyncedAt)}`}
                >
                  <Chip
                    size="small"
                    color={connectionChipColor(state.status)}
                    variant="outlined"
                    label={`${panel.label}: ${CONNECTION_STATUS_LABELS[state.status]}`}
                  />
                </Tooltip>
              );
            })
          : null}
      </Stack>
    );
  }

  // Site truth, to flag where a platform's cached price/stock has drifted.
  const sitePrice = Math.floor(Number(variant.price?.amount ?? 0)) || 0;
  const siteStock = toMarketplaceStockQuantity(variant.inventory?.quantity);

  return (
    <Stack
      gap={0.5}
      sx={{ minWidth: 0, width: '100%' }}
      role="list"
      aria-label="وضعیت مارکت‌پلیس‌ها"
    >
      {connectionStates ? (
        <Stack direction="row" gap={0.5} flexWrap="wrap" aria-label="وضعیت snapshot دیتابیس">
          {PANELS.map((panel) => {
            const state = connectionStates[panel.service];
            return (
              <Tooltip
                key={panel.service}
                title={`${CONNECTION_STATUS_LABELS[state.status]} — ${formatSnapshotTime(state.lastSyncedAt)}`}
              >
                <Chip
                  size="small"
                  color={connectionChipColor(state.status)}
                  variant="outlined"
                  label={`${panel.label}: ${CONNECTION_STATUS_LABELS[state.status]}`}
                />
              </Tooltip>
            );
          })}
        </Stack>
      ) : null}
      {rows.map((row) => (
        <MarketplaceBadgeRow key={row.key} row={row} sitePrice={sitePrice} siteStock={siteStock} />
      ))}
    </Stack>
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
      <Typography variant="caption" color="text.secondary">
        این واریانت به هیچ مارکت‌پلیسی متصل نیست.
      </Typography>
    );
  }

  return (
    <Stack sx={{ gap: 1, minWidth: 0 }}>
      <Typography variant="caption" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
        کنترل جداگانهٔ قیمت / موجودی / وضعیت برای هر مارکت‌پلیس (مستقل از قیمت سایت)
      </Typography>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', xl: 'repeat(2, minmax(0, 1fr))' },
          gap: 1,
          minWidth: 0,
          alignItems: 'start',
        }}
      >
        {groups.map((g) => {
          const vendors = Array.from(new Set(g.items.map((it) => it.vendorId)));
          const selectedVendor = selectedVendors[g.service] ?? vendors[0];
          const visibleItems = g.items.filter((it) => it.vendorId === selectedVendor);
          return (
            <Box key={g.service} sx={{ minWidth: 0, display: 'grid', gap: 0.75 }}>
              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                alignItems={{ xs: 'stretch', sm: 'center' }}
                justifyContent="space-between"
                gap={0.75}
                sx={{ px: 0.25 }}
              >
                <Stack direction="row" alignItems="center" gap={0.5} sx={{ minWidth: 0 }}>
                  <Box
                    component={Image}
                    src={g.icon}
                    width={22}
                    height={22}
                    alt=""
                    style={{ borderRadius: 5 }}
                  />
                  <Typography variant="subtitle2" fontWeight={800}>
                    {g.label}
                  </Typography>
                  <Chip size="small" variant="outlined" label={`${fa(vendors.length)} غرفه`} />
                </Stack>
                <TextField
                  select
                  size="small"
                  label="غرفه"
                  value={selectedVendor ?? ''}
                  onChange={(event) =>
                    setSelectedVendors((prev) => ({ ...prev, [g.service]: event.target.value }))
                  }
                  sx={{ minWidth: { xs: '100%', sm: 190 }, maxWidth: { sm: 250 } }}
                  SelectProps={{ displayEmpty: true }}
                >
                  {vendors.map((vendor) => (
                    <MenuItem key={vendor} value={vendor}>
                      {vendor}
                    </MenuItem>
                  ))}
                </TextField>
              </Stack>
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
            </Box>
          );
        })}
      </Box>
      {(variant.dgk?.length ?? 0) > 0 && (
        <Typography variant="caption" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
          تخفیف دیجی‌کالا با Smart Discount ثبت می‌شود؛ اگر شناسه تنوع دیجی‌کالا در اتصال موجود
          نباشد، سیستم به کاهش قیمت فروش برمی‌گردد.
        </Typography>
      )}
    </Stack>
  );
}
