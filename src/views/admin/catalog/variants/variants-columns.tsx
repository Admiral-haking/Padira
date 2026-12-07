'use client';

import { useState } from 'react';

import {
  Button,
  Chip,
  FormControlLabel,
  IconButton,
  Stack,
  Switch,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import {
  EditRounded,
  TuneRounded,
  AutoAwesomeRounded,
  OpenInNewRounded,
} from '@mui/icons-material';
import Link from 'next/link';
import { toast } from 'sonner';

import type { DataColumn } from '@/components/admin/data-list';
import StatusBadge from '@/components/admin/status-badge';
import { adminFullTextSx } from '@/components/admin/admin-tokens';
import VariantMediaGallery from '@/components/variant-media-gallery';

import type { VariantResponse } from './type';
import { MarketplaceBadges } from './marketplace-controls';
import SitePriceEditor, { SiteDiscountAmountView } from './site-price-editor';
import GroupedNumberField from './grouped-number-field';
import VariantInventoryEditor from './variant-inventory-editor';
import {
  formatPriceMismatchDetail,
  formatStockMismatchDetail,
  getPriceMismatchDetails,
  getStockMismatchDetails,
} from './variant-stock-mismatch';
import { VariantColorValue } from './variant-color-value';
import { attributeLabel, attributePriority, attributeText } from './variant-attributes';
import { VariantAttributesEditor } from './variant-attributes-editor';
import { EditableBarcodeField as ExtractedEditableBarcodeField } from './editable-barcode-field';
import { digikalaVariantHref, variantSiteHref } from './variant-links';

export { digikalaVariantHref, variantSiteHref } from './variant-links';

export interface VariantColumnDeps {
  onSelect?: (variant: VariantResponse) => void;
  controlsId: string | null;
  setControlsId: (updater: (current: string | null) => string | null) => void;
  handlePatch: (id: string, patch: Record<string, unknown>) => Promise<boolean>;
  onAskAssistant?: (variant: VariantResponse) => void;
}

function VariantAttributeValues({
  item,
  handlePatch,
}: {
  item: VariantResponse;
  handlePatch: VariantColumnDeps['handlePatch'];
}) {
  const rawValues = item.attributeValues ?? [];
  const duplicateKeys = rawValues.filter(
    ({ key }, index) => rawValues.findIndex((entry) => entry.key === key) !== index,
  );
  const values = (item.attributeValues ?? [])
    .filter(({ key }) => key !== 'color' && key !== 'weightGrams')
    .map(({ key, value }) => ({ key, value: attributeText(value) }))
    .filter(({ value }) => value)
    .sort((a, b) => (attributePriority[a.key] ?? 100) - (attributePriority[b.key] ?? 100));
  if (!values.length && duplicateKeys.length === 0) return null;
  return (
    <Stack direction="row" useFlexGap flexWrap="wrap" sx={{ gap: 0.5, maxWidth: '100%' }}>
      {duplicateKeys.length > 0 && (
        <Stack direction="row" alignItems="center" gap={0.5}>
          <Chip
            size="small"
            color="error"
            variant="outlined"
            label="مشخصات تکراری"
            title="این واریانت کلید مشخصهٔ تکراری دارد."
          />
          <Button
            size="small"
            color="error"
            variant="outlined"
            onClick={() => {
              const seen = new Set<string>();
              const repaired = rawValues
                .filter(({ key }) => {
                  if (seen.has(key)) return false;
                  seen.add(key);
                  return true;
                })
                .map(({ key, value }) => ({ key, value }));
              void handlePatch(item._id, {
                attributeValues: repaired,
                expectedUpdatedAt: item.updatedAt,
              }).then((ok) => ok && toast.success('مشخصات تکراری اصلاح شد'));
            }}
          >
            اصلاح خودکار
          </Button>
        </Stack>
      )}
      {values.map(({ key, value }) => (
        <Chip
          key={`${key}-${value}`}
          size="small"
          variant="outlined"
          label={`${attributeLabel(key)}: ${value}`}
          sx={{
            maxWidth: '100%',
            height: 23,
            '& .MuiChip-label': { overflow: 'hidden', textOverflow: 'ellipsis' },
          }}
        />
      ))}
    </Stack>
  );
}

/**
 * Column definitions for the variants list.
 *
 * The old table wrote its own mobile labels inline (`<Typography
 * className="variant-mobile-label">موجودی</Typography>`) inside each cell. Two
 * consequences, both visible on a phone: the inventory cell printed "موجودی"
 * immediately above a TextField already labelled "موجودی اصلی", and the barcode
 * and actions cells printed a label above content that was either empty or a
 * pair of icon buttons. Labels now live on the column and the list decides
 * whether to render them, so a cell that labels itself sets `hideLabel`.
 */
export function buildVariantColumns(deps: VariantColumnDeps): DataColumn<VariantResponse>[] {
  const { onSelect, controlsId, setControlsId, handlePatch, onAskAssistant } = deps;

  const productColumn: DataColumn<VariantResponse> = {
    key: 'product',
    header: 'کالا',
    role: 'title',
    width: 270,
    render: (item) => (
      <Stack direction="row" alignItems="center" sx={{ gap: 1, minWidth: 0 }}>
        <VariantMediaGallery mediaIds={item.mediaIds} size={48} alt={item.displayName} />
        <Stack sx={{ minWidth: 0, flex: 1 }} spacing={0.25}>
          <Typography
            component={Link}
            target="_blank"
            href={`/product/${item.product.slug}`}
            sx={{
              ...adminFullTextSx,
              fontSize: 13,
              fontWeight: 600,
              lineHeight: 1.7,
              color: 'text.primary',
              textDecoration: 'none',
              '&:hover': { textDecoration: 'underline' },
            }}
          >
            {item.displayName || item.product?.title || 'کالای بدون عنوان'}
          </Typography>
          <Stack direction="row" gap={0.5} flexWrap="wrap" alignItems="center">
            <Button
              component={Link}
              href={variantSiteHref(item.product.slug, item._id)}
              target="_blank"
              size="small"
              variant="text"
              startIcon={<OpenInNewRounded sx={{ fontSize: 14 }} />}
              sx={{ minWidth: 0, px: 0.5, fontSize: 11 }}
            >
              مشاهدهٔ همین واریانت در سایت
            </Button>
            {item.dgk
              ?.filter((entry) => entry.dgkProductId)
              .map((entry) => (
                <Button
                  key={entry._id}
                  component="a"
                  href={digikalaVariantHref(entry.dgkProductId, entry.dgkVariantId)}
                  target="_blank"
                  rel="noreferrer"
                  size="small"
                  variant="text"
                  sx={{ minWidth: 0, px: 0.5, fontSize: 11, color: 'error.main' }}
                >
                  <OpenInNewRounded sx={{ fontSize: 14, mr: 0.25 }} />
                  همین واریانت در دیجی‌کالا {entry.dgkVariantId ? `#${entry.dgkVariantId}` : ''}
                </Button>
              ))}
          </Stack>
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ direction: 'ltr', textAlign: 'right' }}
          >
            SKU: {item.sku || '—'} · بارکد: {item.barcode || 'ثبت نشده'}
          </Typography>
          <VariantColorValue item={item} />
          <VariantAttributeValues item={item} handlePatch={handlePatch} />
          {!onSelect && <VariantAttributesEditor item={item} handlePatch={handlePatch} />}
        </Stack>
      </Stack>
    ),
  };

  const barcodeColumn: DataColumn<VariantResponse> = {
    key: 'barcode',
    header: 'کد محصول',
    width: 160,
    render: (item) =>
      onSelect ? (
        <Chip label={item.barcode || 'N/A'} size="small" sx={{ direction: 'ltr' }} />
      ) : (
        <ExtractedEditableBarcodeField item={item} handlePatch={handlePatch} />
      ),
  };

  const actionsColumn: DataColumn<VariantResponse> = {
    key: 'actions',
    header: 'عملیات',
    role: 'actions',
    align: 'end',
    width: 88,
    render: (item) =>
      onSelect ? (
        <Button variant="outlined" size="small" fullWidth onClick={() => onSelect(item)}>
          اتصال
        </Button>
      ) : (
        <Stack
          direction="row"
          sx={{
            gap: 0.5,
            minWidth: 0,
            flexWrap: 'wrap',
            justifyContent: { xs: 'flex-start', md: 'flex-end' },
            '& .MuiIconButton-root': { width: 40, height: 40, flexShrink: 0 },
          }}
        >
          <Tooltip title="ویرایش محصول">
            <IconButton
              size="small"
              component={Link}
              href={`/admin/catalog/products/save?id=${item.product._id}`}
              aria-label={`ویرایش محصول ${item.displayName}`}
            >
              <EditRounded fontSize="small" />
            </IconButton>
          </Tooltip>
          <Tooltip title="کنترل جداگانهٔ مارکت‌پلیس‌ها">
            <IconButton
              size="small"
              aria-label={`کنترل تفکیکی مارکت‌پلیس‌ها برای ${item.displayName}`}
              aria-expanded={controlsId === item._id}
              aria-controls={`mp-controls-${item._id}`}
              color={controlsId === item._id ? 'secondary' : 'default'}
              onClick={() => setControlsId((current) => (current === item._id ? null : item._id))}
            >
              <TuneRounded fontSize="small" />
            </IconButton>
          </Tooltip>
          {onAskAssistant && (
            <Tooltip title="ارسال واریانت به دستیار هوش مصنوعی">
              <IconButton
                size="small"
                color="primary"
                aria-label={`ارسال ${item.displayName} به دستیار`}
                onClick={() => onAskAssistant(item)}
              >
                <AutoAwesomeRounded fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
        </Stack>
      ),
  };

  if (onSelect) {
    return [productColumn, barcodeColumn, actionsColumn];
  }

  return [
    productColumn,
    {
      key: 'inventory',
      width: 220,
      header: 'موجودی اصلی / رزرو / باقی‌مانده',
      // The editor's own TextField is labelled "موجودی اصلی" and its chips name
      // the reserved and remaining figures, so a column label here would be the
      // third copy of the same words.
      hideLabel: true,
      role: 'wide',
      render: (item) => (
        <VariantInventoryEditor
          variant={item}
          onCommit={(quantity, options) =>
            handlePatch(item._id, options?.forceSync ? { syncStock: true } : { quantity })
          }
        />
      ),
    },
    {
      key: 'sitePrice',
      width: 210,
      header: 'قیمت هر سایت',
      // Full width on a phone card: each row inside is a 58px site name plus a
      // 104px field, so a half-width column would wrap the label off its input.
      role: 'wide',
      render: (item) => (
        <SitePriceEditor
          sitePrices={item.sitePrices}
          fallback={item.price.amount}
          field="amount"
          onCommit={(siteKey, value) =>
            handlePatch(item._id, { sitePrices: { [siteKey]: { amount: value } } })
          }
        />
      ),
    },
    {
      key: 'cost',
      width: 132,
      header: 'بهای تمام‌شده',
      render: (item) => (
        <GroupedNumberField
          key={`cost-${item._id}-${item.price.costPrice || 0}`}
          defaultValue={item.price.costPrice || 0}
          maxWidth={128}
          min={0}
          onCommit={(value) => handlePatch(item._id, { costPrice: value })}
        />
      ),
    },
    {
      key: 'finalPrice',
      width: 210,
      header: 'قیمت همراه با تخفیف',
      role: 'wide',
      render: (item) => (
        <SitePriceEditor
          sitePrices={item.sitePrices}
          fallback={item.price.amount}
          field="offer"
          onCommit={(siteKey, value) =>
            handlePatch(item._id, { sitePrices: { [siteKey]: { offer: value } } })
          }
        />
      ),
    },
    {
      key: 'discount',
      width: 210,
      header: 'مبلغ تخفیف هر سایت',
      role: 'wide',
      render: (item) => (
        <SiteDiscountAmountView sitePrices={item.sitePrices} fallback={item.offer?.amount || 0} />
      ),
    },
    {
      key: 'active',
      width: 92,
      header: 'وضعیت',
      render: (item) => (
        <Tooltip title={item.active === false ? 'غیرفعال — در سایت نمایش داده نمی‌شود' : 'فعال'}>
          <FormControlLabel
            sx={{ m: 0 }}
            control={
              <Switch
                size="small"
                color="success"
                checked={item.active !== false}
                onChange={(_, checked) => handlePatch(item._id, { active: checked })}
              />
            }
            label={
              <Typography
                variant="caption"
                color={item.active === false ? 'text.secondary' : 'success.main'}
              >
                {item.active === false ? 'غیرفعال' : 'فعال'}
              </Typography>
            }
          />
        </Tooltip>
      ),
    },
    {
      key: 'services',
      width: 270,
      header: 'سرویس‌ها',
      role: 'wide',
      render: (item) => {
        const stockDetails = getStockMismatchDetails(item);
        const priceDetails = getPriceMismatchDetails(item);
        const details = [
          ...stockDetails.map(formatStockMismatchDetail),
          ...priceDetails.map(formatPriceMismatchDetail),
        ];
        return (
          <Stack sx={{ gap: 0.75, minWidth: 0, width: '100%', alignItems: 'stretch' }}>
            <MarketplaceBadges variant={item} />
            {details.length > 0 ? (
              <StatusBadge
                tone="critical"
                label={
                  stockDetails.length > 0 && priceDetails.length > 0
                    ? 'اختلاف قیمت و موجودی'
                    : priceDetails.length > 0
                      ? 'اختلاف قیمت'
                      : 'اختلاف موجودی'
                }
                title={details.join(' | ')}
              />
            ) : null}
          </Stack>
        );
      },
    },
    barcodeColumn,
    actionsColumn,
  ];
}
