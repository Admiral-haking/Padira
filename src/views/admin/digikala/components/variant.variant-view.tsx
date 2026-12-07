import { DgkVariantsResponse } from '@/services/digikala/products';
import { Get } from '@/services/http/client';
import {
  Box,
  Button,
  Chip,
  Dialog,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Checkbox,
  IconButton,
  LinearProgress,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import axios from 'axios';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import DialogCloseButton from './dialog-close-button';
import { DGK_SYSTEM_PROMPT } from '../constants/system-prompt';
import { DGK_USER_PROMPT_TEMPLATE } from '../constants/user-prompt-template';
import Orderly from '@/components/orderly';
import { ContentCopyRounded } from '@mui/icons-material';
import { RefreshButton } from '@/components/refresh';
import DgkActivationToggle from './activation-toggle';
import {
  fetchProductImages,
  downloadAndUploadImagesParallel,
  downloadAndUploadImage,
  analyzeImageWithAI,
} from '@/services/digikala/dgk-image-utils';
import useLocalStorage from '@/hooks/use-localStorage';
import {
  type IPrefix,
  type VariantFormValue,
  LARGE_VARIANT_COUNT,
  AI_PROMPT_VARIANT_LIMIT,
  GALLERY_IMAGES_NORMAL,
  GALLERY_IMAGES_LARGE,
  VARIANT_IMAGE_CONCURRENCY,
  MAX_AI_EXTRA_IMAGE_UPLOADS,
  DRAFT_KEY_PREFIX,
  RESERVED_CODES_PREFIX,
  UNIT_OPTIONS,
  uniqueStrings,
  cleanImageUrl,
  compactDigikalaVariant,
  variantCodeKey,
  copyTextToClipboard,
  normalizeGeneratedVariants,
  uploadImagesByUrl,
  persistImportDraft,
} from './variant-helpers';

import type { useVariantController } from './variant.variant-controller';
import { VariantSelectionToolbar } from './variant-selection-toolbar';
import { getVariantRowIdentity } from './variant-row-model';
import { dgkVariantTableSx } from './variant-table-layout';
import { DgkVariantTitleCell } from './DgkVariantTitleCell';
import { DgkVariantPriceCell } from './DgkVariantPriceCell';
import { DgkVariantSellerCodeCell } from './DgkVariantSellerCodeCell';
import { DgkVariantStockCell } from './DgkVariantStockCell';

type Model = ReturnType<typeof useVariantController>;

export function renderVariant(model: Model) {
  const {
    product_id,
    vendorId,
    product,
    categories,
    types,
    loading,
    setLoading,
    response,
    setResponse,
    asking,
    setAsking,
    prefixes,
    setPrefixes,
    prefixSelected,
    setPrefixSelected,
    start,
    setStart,
    includeVariantImagesForAi,
    setIncludeVariantImagesForAi,
    variantImageAsPrimary,
    setVariantImageAsPrimary,
    reservedCodes,
    setReservedCodes,
    activeCodeKey,
    setCopiedCodeKeys,
    setActiveCodeKey,
    codeRowRefs,
    bulkBusy,
    bulkProgress,
    selectedVariants,
    setSelectedVariants,
    selectableVariantIds,
    allVariantsSelected,
    someVariantsSelected,
    toggleSelectVariant,
    toggleSelectAllVariants,
    patchActiveLocal,
    bulkSetActivation,
    missingCodeItems,
    getReservedCode,
    handleLoadProducts,
    handleTalkToDeepseek,
    persistReservedCodes,
    handleCopyAccountingCode,
  } = model;
  return (
    <>
      {loading && <LinearProgress />}
      {!!prefixSelected && (response?.data.items.length ?? 0) > 0 && (
        <VariantSelectionToolbar
          selectedCount={selectedVariants.size}
          bulkBusy={bulkBusy}
          vendorId={vendorId}
          bulkProgress={bulkProgress}
          onClear={() => setSelectedVariants(new Set())}
          onActivate={() => bulkSetActivation(true)}
          onDeactivate={() => bulkSetActivation(false)}
        />
      )}
      {!!prefixSelected ? (
        <TableContainer
          sx={{
            width: '100%',
            overflowX: 'auto',
            border: 1,
            borderColor: 'divider',
            borderRadius: 1,
          }}
        >
          <Table sx={dgkVariantTableSx}>
            <TableHead>
              <TableRow>
                <TableCell width="5%" padding="checkbox">
                  <Checkbox
                    size="small"
                    checked={allVariantsSelected}
                    indeterminate={!allVariantsSelected && someVariantsSelected}
                    onChange={(e) => toggleSelectAllVariants(e.target.checked)}
                    disabled={bulkBusy}
                  />
                </TableCell>
                <TableCell width="6%">#</TableCell>
                <TableCell width="34%">نام تنوع</TableCell>
                <TableCell width="13%">قیمت</TableCell>
                <TableCell width="16%">وضعیت دیجی‌کالا</TableCell>
                <TableCell width="13%">موجودی</TableCell>
                <TableCell width="13%">کد فروشنده</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {response?.data.items.map((x, i) => {
                const accountingCode = getReservedCode(x, i);
                const rowIdentity = getVariantRowIdentity(
                  x as unknown as Record<string, unknown>,
                  i,
                  activeCodeKey,
                  accountingCode,
                );
                const {
                  existingSupplierCode,
                  siteSupplierCode,
                  registeredInDigikala,
                  codeKey,
                  isActiveCodeRow,
                } = rowIdentity;
                return (
                  <TableRow
                    key={x.id}
                    ref={(node) => {
                      codeRowRefs.current[codeKey] = node;
                    }}
                    sx={{
                      bgcolor:
                        isActiveCodeRow || registeredInDigikala
                          ? 'rgba(var(--mui-palette-success-mainChannel) / 0.08)'
                          : undefined,
                      outline: isActiveCodeRow
                        ? '2px solid rgba(var(--mui-palette-success-mainChannel) / 0.35)'
                        : undefined,
                      outlineOffset: isActiveCodeRow ? -2 : undefined,
                      transition: 'background-color 180ms ease, outline-color 180ms ease',
                    }}
                  >
                    <TableCell padding="checkbox" data-label="انتخاب">
                      {(() => {
                        const vId = Number(x.product_variant_id || x.id);
                        return Number.isFinite(vId) && vId > 0 ? (
                          <Checkbox
                            size="small"
                            checked={selectedVariants.has(vId)}
                            onChange={(e) => toggleSelectVariant(vId, e.target.checked)}
                            disabled={bulkBusy}
                          />
                        ) : null;
                      })()}
                    </TableCell>
                    <TableCell data-label="#">{x.id}</TableCell>
                    <TableCell data-label="نام تنوع">
                      <DgkVariantTitleCell
                        title={x.title}
                        imageSrc={x.image_src}
                        fallbackImageSources={(response?.data.items ?? []).map(
                          (item) => item.image_src,
                        )}
                        productId={product_id}
                        digikalaVariantId={Number(x.product_variant_id || x.id)}
                        siteProductSlug={String((x as any).site_product_slug ?? '') || undefined}
                      />
                    </TableCell>
                    <TableCell data-label="قیمت">
                      <DgkVariantPriceCell priceSale={x.price_sale} />
                    </TableCell>
                    <TableCell data-label="وضعیت دیجی‌کالا">
                      <Stack direction="row" gap={0.75} flexWrap="wrap" alignItems="center">
                        <DgkActivationToggle
                          vendorId={vendorId}
                          dgkVariantId={Number(x.product_variant_id || x.id)}
                          active={x.active !== false}
                          disabled={bulkBusy}
                          onChanged={(active) =>
                            patchActiveLocal(Number(x.product_variant_id || x.id), active)
                          }
                        />
                        <Chip
                          size="small"
                          color={Number(x.marketplace_seller_stock) > 0 ? 'success' : 'error'}
                          variant={Number(x.marketplace_seller_stock) > 0 ? 'outlined' : 'filled'}
                          label={Number(x.marketplace_seller_stock) > 0 ? 'موجود' : 'موجودی صفر'}
                        />
                        <Button
                          size="small"
                          component={Link}
                          target="_blank"
                          href={`https://seller.digikala.com/pwa/product/${product_id}/variant`}
                        >
                          پنل دیجی‌کالا
                        </Button>
                      </Stack>
                    </TableCell>
                    <TableCell data-label="موجودی">
                      <DgkVariantStockCell
                        vendorId={vendorId}
                        variantId={Number(x.product_variant_id || x.id)}
                        stock={Number(x.marketplace_seller_stock ?? 0)}
                        busy={bulkBusy}
                        onUpdated={(stock) => {
                          setResponse((current) => {
                            if (!current) return current;
                            return {
                              ...current,
                              data: {
                                ...current.data,
                                items: current.data.items.map((item) =>
                                  Number(item.product_variant_id || item.id) ===
                                  Number(x.product_variant_id || x.id)
                                    ? { ...item, marketplace_seller_stock: stock }
                                    : item,
                                ),
                              },
                            };
                          });
                        }}
                      />
                    </TableCell>
                    <TableCell data-label="کد فروشنده">
                      <DgkVariantSellerCodeCell
                        existingSupplierCode={existingSupplierCode}
                        siteSupplierCode={siteSupplierCode}
                        registeredInDigikala={registeredInDigikala}
                        accountingCode={accountingCode}
                        isActiveCodeRow={isActiveCodeRow}
                        loading={loading}
                        onCopySiteCode={async () => {
                          try {
                            await copyTextToClipboard(siteSupplierCode);
                            setCopiedCodeKeys((current) => new Set(current).add(codeKey));
                            toast.success(`کد سایت ${siteSupplierCode} کپی شد.`);
                          } catch {
                            toast.error('کپی کد سایت انجام نشد.');
                          }
                        }}
                        onCopyAccountingCode={() =>
                          void handleCopyAccountingCode(x, i, accountingCode)
                        }
                      />
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
      ) : (
        <Dialog
          open
          maxWidth="md"
          fullWidth
          onClose={() => setPrefixSelected('__existing__')}
          PaperProps={{
            sx: {
              width: 'min(calc(100vw - 24px), 860px)',
              maxHeight: 'min(760px, calc(100dvh - 32px))',
              m: 1.5,
            },
          }}
        >
          <DialogTitle sx={{ position: 'relative', pr: 6 }}>
            کد حسابداری
            <DialogCloseButton
              onClose={() => setPrefixSelected('__existing__')}
              disabled={loading}
            />
          </DialogTitle>
          <DialogContent sx={{ overflowY: 'auto', px: { xs: 2, sm: 3 }, py: 2.5 }}>
            <Stack gap={2} sx={{ width: '100%' }}>
              <Typography variant="body2" color="text.secondary">
                برای {missingCodeItems.length.toLocaleString('fa-IR')} واریانت بدون کد، کد جدید رزرو
                می‌شود.
              </Typography>
              {prefixes?.map((x) => (
                <Button
                  key={x.prefix}
                  disabled={loading}
                  onClick={async () => {
                    const items = response?.data.items ?? [];
                    const itemsWithoutCode = items.filter(
                      (item) =>
                        !String(
                          (item as any)?.supplier_code ??
                            (item as any)?.seller_code ??
                            (item as any)?.sellerCode ??
                            '',
                        ).trim(),
                    );
                    if (!itemsWithoutCode.length) {
                      setPrefixSelected('__existing__');
                      setReservedCodes({});
                      toast.info('همه واریانت‌ها کد فروشنده دارند.');
                      return;
                    }
                    // Reserve codes for ALL variants without a seller code at once
                    // (bulk) so a multi-variant product doesn't require reserving
                    // one code at a time.
                    setLoading(true);
                    try {
                      const count = itemsWithoutCode.length;
                      const { data } = await axios.patch('/api/barcode', {
                        prefix: x.prefix,
                        inc: count,
                      });
                      const prefixValue = String(data?.prefix || x.prefix);
                      const startValue = Number(data?.start || x.last + 1);
                      const codes: string[] =
                        Array.isArray(data?.codes) && data.codes.length === count
                          ? data.codes.map((code: unknown) => String(code))
                          : Array.from(
                              { length: count },
                              (_, idx) =>
                                prefixValue + '-' + String(startValue + idx).padStart(6, '0'),
                            );
                      const nextReservedCodes: Record<string, string> = {};
                      itemsWithoutCode.forEach((item, idx) => {
                        nextReservedCodes[variantCodeKey(item, items.indexOf(item))] = codes[idx];
                      });
                      const firstKey = variantCodeKey(
                        itemsWithoutCode[0],
                        items.indexOf(itemsWithoutCode[0]),
                      );
                      const lastStart = startValue + count - 1;
                      setReservedCodes(nextReservedCodes);
                      setActiveCodeKey(firstKey);
                      setPrefixSelected(prefixValue);
                      setStart(lastStart);
                      try {
                        const saveKey = `${RESERVED_CODES_PREFIX}${product_id}`;
                        sessionStorage.setItem(
                          saveKey,
                          JSON.stringify({
                            prefixSelected: prefixValue,
                            start: lastStart,
                            reservedCodes: nextReservedCodes,
                          }),
                        );
                      } catch {}
                      toast.success(`${count.toLocaleString('fa-IR')} کد فروشنده رزرو شد`);
                    } catch {
                      toast.error('کد حسابداری رزرو نشد. دوباره تلاش کن.');
                    } finally {
                      setLoading(false);
                    }
                  }}
                >
                  {x.name} ({x.prefix})
                </Button>
              ))}
            </Stack>
          </DialogContent>
        </Dialog>
      )}

      <Stack direction="row" gap={2}>
        <Orderly
          buttonProps={{
            variant: 'contained',
            children: 'وارد کردن محصول',
            fullWidth: true,
            size: 'large',
          }}
          hideFinish
          mountChildrenOnOpen
          title={`نوع محصول را انتخاب کنید`}
        >
          {asking && <LinearProgress />}
          <Stack gap={2}>
            {asking && (
              <Typography variant="body2" color="text.secondary" textAlign="center">
                در حال دریافت و تحلیل تصاویر محصول و تولید اطلاعات...
              </Typography>
            )}
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              gap={1}
              flexWrap="wrap"
              sx={{
                p: 1,
                border: 1,
                borderColor: 'divider',
                borderRadius: 1,
                bgcolor: 'background.default',
              }}
            >
              <FormControlLabel
                control={
                  <Checkbox
                    checked={includeVariantImagesForAi}
                    onChange={(event) => setIncludeVariantImagesForAi(event.target.checked)}
                  />
                }
                label="استفاده از عکس‌های واریانت در هوش مصنوعی"
              />
              <FormControlLabel
                control={
                  <Checkbox
                    checked={variantImageAsPrimary}
                    onChange={(event) => setVariantImageAsPrimary(event.target.checked)}
                  />
                }
                label="عکس هر واریانت تصویر اصلی همان واریانت باشد"
              />
            </Stack>
            {types?.map((t) => (
              <Button
                key={t.id || t._id}
                variant="contained"
                fullWidth
                onClick={() => handleTalkToDeepseek(JSON.stringify(t), t.id || t._id)}
                disabled={asking}
              >
                {t.name}
              </Button>
            ))}
          </Stack>
        </Orderly>
        {Object.keys(reservedCodes).length > 0 && (
          <Button
            variant="outlined"
            startIcon={<ContentCopyRounded />}
            onClick={async () => {
              const allCodes = Object.values(reservedCodes).filter(Boolean).join('\n');
              if (!allCodes) return;
              try {
                await copyTextToClipboard(allCodes);
                toast.success(
                  `${Object.keys(reservedCodes).length.toLocaleString('fa-IR')} کد فروشنده کپی شد`,
                );
              } catch {
                toast.error('کپی همه کدها انجام نشد.');
              }
            }}
          >
            کپی همه کدها
          </Button>
        )}
        <RefreshButton onClick={handleLoadProducts} />
      </Stack>
    </>
  );
}
