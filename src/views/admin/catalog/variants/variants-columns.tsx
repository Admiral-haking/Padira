'use client';

import { ExternalLink, Pencil, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { toast } from 'sonner';

import type { DataColumn } from '@/components/admin/data-list';
import VariantMediaGallery from '@/components/variant-media-gallery';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';

import type { VariantResponse } from './type';
import SitePriceEditor, { SiteDiscountAmountView } from './site-price-editor';
import GroupedNumberField from './grouped-number-field';
import VariantInventoryEditor from './variant-inventory-editor';
import { VariantColorValue } from './variant-color-value';
import { attributeLabel, attributePriority, attributeText } from './variant-attributes';
import { VariantAttributesEditor } from './variant-attributes-editor';
import { EditableBarcodeField as ExtractedEditableBarcodeField } from './editable-barcode-field';
import { digikalaVariantHref, variantSiteHref } from './variant-links';

export { digikalaVariantHref, variantSiteHref } from './variant-links';

export interface VariantColumnDeps {
  onSelect?: (variant: VariantResponse) => void;
  /** @deprecated retained for callers that still own the legacy row state. */
  controlsId?: string | null;
  /** @deprecated retained for callers that still own the legacy row state. */
  setControlsId?: (updater: (current: string | null) => string | null) => void;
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
    <div className="flex max-w-full flex-wrap gap-1">
      {duplicateKeys.length > 0 && (
        <div className="flex items-center gap-1">
          <Badge
            variant="outline"
            className="border-destructive/30 text-destructive"
            title="این واریانت کلید مشخصهٔ تکراری دارد."
          >
            مشخصات تکراری
          </Badge>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-7 border-destructive/30 px-2 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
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
        </div>
      )}
      {values.map(({ key, value }) => (
        <Badge key={`${key}-${value}`} variant="outline" className="h-[23px] max-w-full px-2">
          <span className="max-w-full min-w-0 truncate">{`${attributeLabel(key)}: ${value}`}</span>
        </Badge>
      ))}
    </div>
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
  const { onSelect, handlePatch, onAskAssistant } = deps;

  const productColumn: DataColumn<VariantResponse> = {
    key: 'product',
    header: 'کالا',
    role: 'title',
    width: 270,
    render: (item) => (
      <div className="flex min-w-0 items-center gap-2">
        <VariantMediaGallery mediaIds={item.mediaIds} size={48} alt={item.displayName} />
        <div className="min-w-0 flex-1 space-y-0.5">
          <Link
            target="_blank"
            href={`/product/${item.product.slug}`}
            className="block min-w-0 break-words text-[13px] font-semibold leading-7 text-foreground no-underline hover:underline"
          >
            {item.displayName || item.product?.title || 'کالای بدون عنوان'}
          </Link>
          <div className="flex flex-wrap items-center gap-1">
            <Button asChild size="sm" variant="link" className="h-auto min-w-0 px-1 text-[11px]">
              <Link href={variantSiteHref(item.product.slug, item._id)} target="_blank">
                <ExternalLink aria-hidden="true" className="size-3.5" />
                مشاهدهٔ همین واریانت در سایت
              </Link>
            </Button>
          </div>
          <p className="text-right text-xs text-muted-foreground" dir="ltr">
            SKU: {item.sku || '—'} · بارکد: {item.barcode || 'ثبت نشده'}
          </p>
          <VariantColorValue item={item} />
          <VariantAttributeValues item={item} handlePatch={handlePatch} />
          {!onSelect && <VariantAttributesEditor item={item} handlePatch={handlePatch} />}
        </div>
      </div>
    ),
  };

  const barcodeColumn: DataColumn<VariantResponse> = {
    key: 'barcode',
    header: 'کد محصول',
    width: 160,
    render: (item) =>
      onSelect ? (
        <Badge variant="outline" dir="ltr" className="font-normal">
          {item.barcode || 'N/A'}
        </Badge>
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
        <Button variant="outline" size="sm" className="w-full" onClick={() => onSelect(item)}>
          اتصال
        </Button>
      ) : (
        <div className="flex min-w-0 flex-wrap justify-start gap-1 md:justify-end">
          <Button
            asChild
            variant="ghost"
            size="icon"
            className="size-10 shrink-0"
            title="ویرایش محصول"
            aria-label={`ویرایش محصول ${item.displayName}`}
          >
            <Link href={`/admin/catalog/products/save?id=${item.product._id}`}>
              <Pencil aria-hidden="true" className="size-4" />
            </Link>
          </Button>
          {onAskAssistant && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-10 shrink-0 text-primary"
              title="ارسال واریانت به دستیار هوش مصنوعی"
              aria-label={`ارسال ${item.displayName} به دستیار`}
              onClick={() => onAskAssistant(item)}
            >
              <Sparkles aria-hidden="true" className="size-4" />
            </Button>
          )}
        </div>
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
          onCommit={(quantity) => handlePatch(item._id, { quantity })}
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
        <div
          title={item.active === false ? 'غیرفعال — در سایت نمایش داده نمی‌شود' : 'فعال'}
          className="flex items-center gap-2"
        >
          <Switch
            aria-label={`وضعیت ${item.displayName}`}
            checked={item.active !== false}
            onChange={(event) => handlePatch(item._id, { active: event.target.checked })}
            className="has-[:checked]:bg-emerald-600"
          />
          <span
            className={`text-xs ${item.active === false ? 'text-muted-foreground' : 'text-emerald-700'}`}
          >
            {item.active === false ? 'غیرفعال' : 'فعال'}
          </span>
        </div>
      ),
    },
    barcodeColumn,
    actionsColumn,
  ];
}
