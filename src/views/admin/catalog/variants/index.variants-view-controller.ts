'use client';
import { useMemo } from 'react';
import { VariantResponse } from './type';
import { PATCH, POST } from '@/services/http/client';
import { useVariantBulkJob } from './use-variant-bulk-job';
import { toast } from 'sonner';
import type { Props, WithPage } from './variants-types';
import { normalizeDateInput } from '@/lib/jalali';
import { parseLocalizedNumber } from './index';
import { useVariantSelection } from './use-variant-selection';
import { useVariantFilters } from './use-variant-filters';
import { executeBulkBatches, type BulkBatchResult } from './variants-bulk-operations';
import { useVariantInventoryLoader } from './use-variant-inventory-loader';
import { useVariantBulkEditorState } from './use-variant-bulk-editor-state';
import { useVariantBulkActions } from './use-variant-bulk-actions';
import { useVariantBulkFormActions } from './use-variant-bulk-form-actions';
import { useVariantViewState } from './use-variant-view-state';
import {
  buildBulkAttributePatch,
  buildBulkDiscount,
  buildBulkPrice,
  validateBulkDiscount,
} from './variants-bulk-payload';
import { buildVariantExportUrl } from './variant-export';

export function useVariantsViewController({ onSelect, search }: Props) {
  const {
    page,
    setPage,
    query: q,
    setQuery: setQ,
    tab,
    setTab,
    controlsId,
    setControlsId,
    displayMode,
    setDisplayMode,
    columnVisibility,
    setColumnVisibility,
    resetPage: resetVariantPage,
  } = useVariantViewState(search || '');
  const bulkEditor = useVariantBulkEditorState();
  const {
    sync,
    setSync,
    bulkBusy,
    setBulkBusy,
    resyncReport,
    setResyncReport,
    bulkConfirm,
    setBulkConfirm,
    bulkDiscountOpen,
    setBulkDiscountOpen,
    bulkDiscountTargets,
    setBulkDiscountTargets,
    bulkDiscountPercent,
    setBulkDiscountPercent,
    bulkDiscountFinalPrice,
    setBulkDiscountFinalPrice,
    bulkDiscountMode,
    setBulkDiscountMode,
    bulkDiscountRoundTo,
    setBulkDiscountRoundTo,
    bulkDiscountLabel,
    setBulkDiscountLabel,
    bulkDiscountStartsAt,
    setBulkDiscountStartsAt,
    bulkDiscountEndsAt,
    setBulkDiscountEndsAt,
    bulkEditOpen,
    setBulkEditOpen,
    bulkEditTargets,
    setBulkEditTargets,
    bulkSiteTargets,
    setBulkSiteTargets,
    bulkVendorTargets,
    setBulkVendorTargets,
    bulkEditActive,
    setBulkEditActive,
    bulkEditPriceMode,
    setBulkEditPriceMode,
    bulkEditPriceValue,
    setBulkEditPriceValue,
    bulkEditPriceRound,
    setBulkEditPriceRound,
    bulkEditQuantity,
    setBulkEditQuantity,
    bulkAttributeKey,
    setBulkAttributeKey,
    bulkAttributeValue,
    setBulkAttributeValue,
    bulkAttributeMultiple,
    setBulkAttributeMultiple,
    bulkEditPreview,
    setBulkEditPreview,
    bulkOperationId,
    setBulkOperationId,
    bulkJob,
    setBulkJob,
    bulkApplyReport,
    setBulkApplyReport,
    bulkPresetPayload,
    bulkPresetName,
    setBulkPresetName,
    bulkPresets,
    loadBulkPresets,
    saveBulkPreset,
    loadBulkPreset,
  } = bulkEditor;

  // ── Comprehensive client-side filtering of the loaded page ────────────────
  const {
    searchText,
    setSearchText,
    facets,
    setFacets,
    ranges,
    setRanges,
    sort,
    setSort,
    committedFilters,
  } = useVariantFilters({
    initialSearch: search,
    query: q,
    onQueryChange: setQ,
    onPageReset: resetVariantPage,
  });

  const {
    loading,
    setLoading,
    variants,
    setVariants,
    variantsHard,
    setVariantsHard,
    handleLoadInventory,
  } = useVariantInventoryLoader({
    page,
    query: q,
    committedFilters,
    hardSearch: !!onSelect,
    onHardSearchLoaded: () => setTab(0),
  });

  const { watchBulkJob, rollbackBulkOperation, retryFailedBulkJob } = useVariantBulkJob({
    bulkJob,
    bulkOperationId,
    setBulkJob,
    setBulkBusy,
    setBulkOperationId,
    setBulkApplyReport,
    handleLoadInventory,
  });

  const selectedVariantTab = !!onSelect
    ? (variantsHard[tab]?.data && variantsHard[tab]) || variants
    : variants;

  // Filtering is now done server-side (whole dataset, correct pagination), so the
  // visible rows are exactly what the server returned for this page.
  const displayData = useMemo(() => selectedVariantTab.data, [selectedVariantTab]);

  const selectableIds = useMemo(() => displayData.map((v) => v._id), [displayData]);
  const {
    selectedIds,
    setSelectedIds,
    selectedCount,
    allSelected,
    toggleOne,
    toggleAll,
    toggleRange,
  } = useVariantSelection(selectableIds);
  // Selection survives pagination, so comparing the global count with the
  // current page size gives a false unchecked state as soon as another page
  // is selected. The header checkbox only represents the visible page.

  const { selectAllFiltered, applyBulkActive, resyncSelectedVariants } = useVariantBulkActions({
    q,
    committedFilters,
    sync,
    selectedIds,
    setSelectedIds,
    displayData,
    setVariants,
    setBulkBusy,
    setBulkConfirm,
    setResyncReport,
    handleLoadInventory,
  });

  const {
    resetBulkEditForm,
    toggleBulkEditTarget,
    resetBulkDiscountForm,
    toggleBulkDiscountTarget,
    toggleBulkDiscountMode,
  } = useVariantBulkFormActions({
    variants: variants.data,
    selectedIds,
    bulkDiscountPercent,
    bulkDiscountFinalPrice,
    bulkDiscountMode,
    setBulkEditTargets,
    setBulkSiteTargets,
    setBulkVendorTargets,
    setBulkEditActive,
    setBulkEditPriceMode,
    setBulkEditPriceValue,
    setBulkEditPriceRound,
    setBulkEditQuantity,
    setBulkAttributeKey,
    setBulkAttributeValue,
    setBulkAttributeMultiple,
    setBulkEditPreview,
    setBulkDiscountTargets,
    setBulkDiscountPercent,
    setBulkDiscountFinalPrice,
    setBulkDiscountMode,
    setBulkDiscountRoundTo,
    setBulkDiscountLabel,
    setBulkDiscountStartsAt,
    setBulkDiscountEndsAt,
  });

  const handlePatch = useVariantPatch({
    variants,
    sync,
    setVariants,
    handleLoadInventory,
    resyncSelectedVariants,
  });

  async function previewBulkEdit() {
    const ids = [...selectedIds];
    if (!ids.length) return;
    const normalizedBulkStart = normalizeDateInput(bulkDiscountStartsAt);
    const normalizedBulkEnd = normalizeDateInput(bulkDiscountEndsAt);
    const payload: Record<string, unknown> = {
      ids,
      sync,
      dryRun: true,
      vendorTargets: bulkVendorTargets,
      siteTargets: bulkSiteTargets,
    };
    if (bulkEditActive !== 'none') {
      payload.active = bulkEditActive === 'activate';
      payload.activeTargets = bulkEditTargets.filter((t) =>
        ['site', 'dgk', 'snp', 'bsl'].includes(t),
      );
    }
    if (bulkEditQuantity.trim()) {
      const quantity = parseLocalizedNumber(bulkEditQuantity, NaN);
      if (!Number.isFinite(quantity) || quantity < 0)
        return toast.error('موجودی واردشده معتبر نیست');
      payload.quantity = quantity;
    }
    if (bulkAttributeKey.trim() || bulkAttributeValue.trim()) {
      if (!bulkAttributeKey.trim() || !bulkAttributeValue.trim())
        return toast.error('کلید و مقدار مشخصهٔ گروهی را کامل کنید');
      payload.attributePatch = buildBulkAttributePatch({
        key: bulkAttributeKey,
        value: bulkAttributeValue,
        multiple: bulkAttributeMultiple,
      });
    }
    if (bulkEditPriceValue.trim()) {
      const value = parseLocalizedNumber(bulkEditPriceValue, NaN);
      if (!Number.isFinite(value) || value <= 0) return toast.error('مقدار قیمت معتبر نیست');
      payload.price = buildBulkPrice({
        targets: bulkEditTargets,
        mode: bulkEditPriceMode,
        value,
        roundTo: parseLocalizedNumber(bulkEditPriceRound, 1000) || 1000,
      });
    }
    if (bulkDiscountPercent.trim() || bulkDiscountFinalPrice.trim()) {
      const percent = parseLocalizedNumber(bulkDiscountPercent, NaN);
      const finalPrice = parseLocalizedNumber(bulkDiscountFinalPrice, NaN);
      if (
        !bulkDiscountFinalPrice.trim() &&
        (!Number.isFinite(percent) || percent < 0 || percent >= 100)
      ) {
        return toast.error('درصد تخفیف باید بین صفر و صد باشد');
      }
      if (percent === 0 && bulkEditTargets.some((target) => target !== 'site')) {
        return toast.error(
          'پاک‌کردن تخفیف فقط برای سایت انجام می‌شود؛ مقصد مارکت‌پلیس را جدا کنید',
        );
      }
      if (bulkEditTargets.includes('dgk') && (!normalizedBulkStart || !normalizedBulkEnd)) {
        return toast.error('برای پیش‌نمایش تخفیف دیجی‌کالا، تاریخ شروع و پایان را انتخاب کنید');
      }
      payload.discount = buildBulkDiscount({
        targets: bulkEditTargets,
        ...(bulkDiscountPercent.trim() ? { percent } : {}),
        ...(bulkDiscountFinalPrice.trim() ? { finalPrice } : {}),
        ...(bulkDiscountRoundTo.trim()
          ? { roundTo: parseLocalizedNumber(bulkDiscountRoundTo, 1000) || 1000 }
          : {}),
        startsAt: normalizedBulkStart,
        endsAt: normalizedBulkEnd,
      });
    }
    if (
      !Object.prototype.hasOwnProperty.call(payload, 'active') &&
      payload.quantity === undefined &&
      !payload.price &&
      !payload.discount &&
      !payload.attributePatch
    ) {
      return toast.error('حداقل یک تغییر را مشخص کنید');
    }
    setBulkBusy(true);
    try {
      const result = (await PATCH('/api/admin/catalog/variants/bulk', payload)) as {
        preview?: Array<{
          id: string;
          title?: string;
          status: string;
          reason?: string;
          before: unknown;
          after: unknown;
        }>;
      };
      setBulkEditPreview(result.preview ?? []);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'پیش‌نمایش آماده نشد');
    } finally {
      setBulkBusy(false);
    }
  }

  async function applyBulkEdit() {
    const ids = [...selectedIds];
    if (!ids.length) return;
    setBulkApplyReport(null);
    const normalizedBulkStart = normalizeDateInput(bulkDiscountStartsAt);
    const normalizedBulkEnd = normalizeDateInput(bulkDiscountEndsAt);
    if (
      (bulkDiscountPercent.trim() || bulkDiscountFinalPrice.trim()) &&
      bulkEditTargets.includes('dgk') &&
      (!normalizedBulkStart || !normalizedBulkEnd)
    ) {
      toast.error('برای تخفیف دیجی‌کالا، تاریخ شروع و پایان را انتخاب کنید');
      return;
    }
    if (!bulkEditPreview.length) {
      toast.error('ابتدا پیش‌نمایش تغییرات را بررسی کنید');
      return;
    }
    const hasActive = bulkEditActive !== 'none';
    const quantityValue = bulkEditQuantity.trim();
    const priceValue = bulkEditPriceValue.trim();
    if (
      !hasActive &&
      !quantityValue &&
      !priceValue &&
      !bulkDiscountPercent.trim() &&
      !bulkDiscountFinalPrice.trim() &&
      !bulkAttributeKey.trim() &&
      !bulkAttributeValue.trim()
    ) {
      toast.error('حداقل یک تغییر (وضعیت، قیمت یا موجودی) را مشخص کنید');
      return;
    }

    const payload: Record<string, unknown> = {
      ids,
      sync,
      vendorTargets: bulkVendorTargets,
      siteTargets: bulkSiteTargets,
    };
    if (hasActive) {
      payload.active = bulkEditActive === 'activate';
      // Digikala has an activation endpoint; Snapp/Basalam use stock zero or
      // the reservation-aware safe ceiling to represent sellability.
      const activeTargets = bulkEditTargets.filter((t) =>
        ['site', 'dgk', 'snp', 'bsl'].includes(t),
      );
      if (!activeTargets.length) {
        toast.error('حداقل یک مقصد برای تغییر وضعیت انتخاب کنید');
        return;
      }
      payload.activeTargets = activeTargets;
    }
    if (quantityValue) {
      const parsed = parseLocalizedNumber(quantityValue, NaN);
      if (!Number.isFinite(parsed) || parsed < 0) {
        toast.error('موجودی واردشده معتبر نیست');
        return;
      }
      const reason = window.prompt('دلیل تغییر گروهی موجودی اصلی را وارد کنید:');
      if (!reason?.trim()) {
        toast.error('برای تغییر موجودی، ثبت دلیل الزامی است.');
        return;
      }
      payload.quantity = parsed;
      payload.stockChangeReason = reason.trim();
    }
    if (bulkAttributeKey.trim() || bulkAttributeValue.trim()) {
      if (!bulkAttributeKey.trim() || !bulkAttributeValue.trim()) {
        toast.error('کلید و مقدار مشخصهٔ گروهی را کامل کنید');
        return;
      }
      payload.attributePatch = buildBulkAttributePatch({
        key: bulkAttributeKey,
        value: bulkAttributeValue,
        multiple: bulkAttributeMultiple,
      });
    }
    if (priceValue) {
      const parsed = parseLocalizedNumber(priceValue, NaN);
      if (!Number.isFinite(parsed) || parsed <= 0) {
        toast.error('مقدار قیمت معتبر نیست');
        return;
      }
      payload.price = buildBulkPrice({
        targets: bulkEditTargets,
        mode: bulkEditPriceMode,
        value: parsed,
        ...(bulkEditPriceRound.trim()
          ? { roundTo: parseLocalizedNumber(bulkEditPriceRound, 1000) || 1000 }
          : {}),
      });
    }
    if (bulkDiscountPercent.trim() || bulkDiscountFinalPrice.trim()) {
      const percent = parseLocalizedNumber(bulkDiscountPercent, NaN);
      const finalPrice = parseLocalizedNumber(bulkDiscountFinalPrice, NaN);
      if (
        !bulkDiscountFinalPrice.trim() &&
        (!Number.isFinite(percent) || percent < 0 || percent >= 100)
      ) {
        toast.error('درصد تخفیف باید بین صفر و صد باشد');
        return;
      }
      if (percent === 0 && bulkEditTargets.some((target) => target !== 'site')) {
        toast.error('پاک‌کردن تخفیف فقط برای سایت انجام می‌شود؛ مقصد مارکت‌پلیس را جدا کنید');
        return;
      }
      if (bulkDiscountFinalPrice.trim() && (!Number.isFinite(finalPrice) || finalPrice <= 0)) {
        toast.error('قیمت نهایی تخفیف معتبر نیست');
        return;
      }
      payload.discount = buildBulkDiscount({
        targets: bulkEditTargets,
        ...(bulkDiscountPercent.trim() ? { percent } : {}),
        ...(bulkDiscountFinalPrice.trim() ? { finalPrice } : {}),
        ...(bulkDiscountRoundTo.trim()
          ? { roundTo: parseLocalizedNumber(bulkDiscountRoundTo, 1000) || 1000 }
          : {}),
        label: bulkDiscountLabel.trim() || undefined,
        startsAt: normalizedBulkStart,
        endsAt: normalizedBulkEnd,
      });
    }

    // Attribute edits and marketplace edits need the synchronous per-item
    // result. Do not send them through the legacy stock-only queue, otherwise a
    // large selection would silently omit the requested attribute change.
    if (ids.length > 20 && !payload.price && !payload.discount && !payload.attributePatch) {
      setBulkBusy(true);
      try {
        const queued = await POST('/api/admin/catalog/variants/bulk/job', {
          ids,
          updates: {
            ...(payload.active !== undefined ? { active: payload.active } : {}),
            ...(payload.quantity !== undefined
              ? { quantity: payload.quantity, stockChangeReason: payload.stockChangeReason }
              : {}),
          },
          sync,
        });
        const jobId = String((queued as any)?.job?._id ?? '');
        setBulkJob({ id: jobId, status: 'queued' });
        toast.success(`عملیات در صف قرار گرفت؛ شناسه: ${jobId}`);
        if (jobId) void watchBulkJob(jobId);
        setSelectedIds(new Set());
        setBulkEditOpen(false);
        resetBulkEditForm();
        return;
      } catch (error) {
        toast.error(error instanceof Error ? error.message : 'افزودن عملیات به صف ناموفق بود');
      } finally {
        setBulkBusy(false);
      }
    }

    setBulkBusy(true);
    const toastId = toast.loading(
      `در حال ویرایش گروهی ${ids.length.toLocaleString('fa-IR')} واریانت...`,
    );
    try {
      const {
        succeeded: ok,
        partial,
        failed,
      } = await executeBulkBatches(ids, async (batch) => {
        const res = await PATCH(`/api/admin/catalog/variants/bulk`, { ...payload, ids: batch });
        if ((res as any)?.operationId) setBulkOperationId(String((res as any).operationId));
        return res as BulkBatchResult;
      });
      const fail = failed.length;
      setBulkApplyReport({ succeeded: ok, partial, failed });
      if (fail) {
        const firstError = failed[0]?.error;
        toast.warning(
          `${ok.toLocaleString('fa-IR')} کامل، ${partial.toLocaleString('fa-IR')} ناقص، ${fail.toLocaleString('fa-IR')} ناموفق${firstError ? `: ${firstError}` : ''}`,
        );
      } else {
        toast.success(`${ok.toLocaleString('fa-IR')} واریانت ویرایش شد`);
      }
      if (!fail) {
        setSelectedIds(new Set());
        setBulkEditOpen(false);
        resetBulkEditForm();
      }
      // The edit can touch price/stock/status and marketplace rows at once —
      // refetch the page instead of duplicating all that update logic locally.
      handleLoadInventory();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'خطا در ویرایش گروهی');
    } finally {
      setBulkBusy(false);
      toast.dismiss(toastId);
    }
  }

  async function applyBulkDiscount() {
    const ids = [...selectedIds];
    if (!ids.length) return;
    setBulkApplyReport(null);
    const normalizedBulkStart = normalizeDateInput(bulkDiscountStartsAt);
    const normalizedBulkEnd = normalizeDateInput(bulkDiscountEndsAt);
    const percent = parseLocalizedNumber(bulkDiscountPercent, NaN);
    const finalPrice = parseLocalizedNumber(bulkDiscountFinalPrice, NaN);
    if (!bulkDiscountTargets.length) {
      toast.error('حداقل یک مقصد تخفیف را انتخاب کنید');
      return;
    }
    const discountError = validateBulkDiscount({
      targets: bulkDiscountTargets,
      ...(bulkDiscountPercent.trim() ? { percent } : {}),
      ...(bulkDiscountFinalPrice.trim() ? { finalPrice } : {}),
      startsAt: normalizedBulkStart,
      endsAt: normalizedBulkEnd,
    });
    if (discountError) {
      toast.error(discountError);
      return;
    }

    setBulkBusy(true);
    const toastId = toast.loading(
      `در حال اعمال تخفیف روی ${ids.length.toLocaleString('fa-IR')} واریانت...`,
    );

    try {
      const payload = {
        ids,
        sync,
        vendorTargets: bulkVendorTargets,
        siteTargets: bulkSiteTargets,
        discount: buildBulkDiscount({
          targets: bulkDiscountTargets,
          ...(bulkDiscountFinalPrice.trim() ? { finalPrice: Math.max(0, finalPrice || 0) } : {}),
          ...(bulkDiscountPercent.trim() ? { percent: Math.max(0, percent || 0) } : {}),
          ...(bulkDiscountRoundTo.trim()
            ? { roundTo: parseLocalizedNumber(bulkDiscountRoundTo, 1000) || 1000 }
            : {}),
          label: bulkDiscountLabel.trim() || undefined,
          startsAt: normalizedBulkStart,
          endsAt: normalizedBulkEnd,
        }),
      };
      const {
        succeeded: ok,
        partial,
        failed,
      } = await executeBulkBatches(ids, async (batch) => {
        const res = await PATCH(`/api/admin/catalog/variants/bulk`, { ...payload, ids: batch });
        return res as BulkBatchResult;
      });
      const fail = failed.length;
      setBulkApplyReport({ succeeded: ok, partial, failed });

      // The server writes sitePrices[].offer and may also update marketplace
      // rows. Reload the authoritative response instead of patching the shared
      // `price.amount` field locally, which made a successful site discount look
      // unchanged in the table.
      await handleLoadInventory();

      if (fail) {
        toast.warning(
          `${ok.toLocaleString('fa-IR')} مورد انجام شد، ${fail.toLocaleString('fa-IR')} ناموفق`,
        );
      } else {
        toast.success(`${ok.toLocaleString('fa-IR')} تخفیف گروهی اعمال شد`);
      }
      if (!fail) {
        setSelectedIds(new Set());
        setBulkDiscountOpen(false);
        resetBulkDiscountForm();
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'خطا در اعمال تخفیف گروهی');
    } finally {
      setBulkBusy(false);
      toast.dismiss(toastId);
    }
  }

  function exportSelectedVariants() {
    const ids = [...selectedIds];
    if (!ids.length) return toast.error('حداقل یک واریانت را انتخاب کنید');
    window.open(buildVariantExportUrl(ids), '_blank', 'noopener');
  }
  function exportSelectedVariantsXlsx() {
    const ids = [...selectedIds];
    if (!ids.length) return toast.error('حداقل یک واریانت را انتخاب کنید');
    window.open(buildVariantExportUrl(ids, 'xlsx'), '_blank', 'noopener');
  }

  return {
    variants,
    onSelect,
    search,
    page,
    setPage,
    q,
    setQ,
    loading,
    setLoading,
    setVariants,
    variantsHard,
    setVariantsHard,
    tab,
    setTab,
    sync,
    setSync,
    controlsId,
    setControlsId,
    displayMode,
    setDisplayMode,
    selectedIds,
    setSelectedIds,
    columnVisibility,
    setColumnVisibility,
    bulkBusy,
    setBulkBusy,
    bulkConfirm,
    setBulkConfirm,
    bulkDiscountOpen,
    setBulkDiscountOpen,
    bulkDiscountTargets,
    setBulkDiscountTargets,
    bulkDiscountPercent,
    setBulkDiscountPercent,
    bulkDiscountFinalPrice,
    setBulkDiscountFinalPrice,
    bulkDiscountMode,
    setBulkDiscountMode,
    toggleBulkDiscountMode,
    bulkDiscountRoundTo,
    setBulkDiscountRoundTo,
    bulkDiscountLabel,
    setBulkDiscountLabel,
    bulkDiscountStartsAt,
    setBulkDiscountStartsAt,
    bulkDiscountEndsAt,
    setBulkDiscountEndsAt,
    bulkEditOpen,
    setBulkEditOpen,
    bulkEditTargets,
    setBulkEditTargets,
    bulkSiteTargets,
    setBulkSiteTargets,
    bulkVendorTargets,
    setBulkVendorTargets,
    bulkEditActive,
    setBulkEditActive,
    bulkEditPriceMode,
    setBulkEditPriceMode,
    bulkEditPriceValue,
    setBulkEditPriceValue,
    bulkEditPriceRound,
    setBulkEditPriceRound,
    bulkEditQuantity,
    bulkAttributeKey,
    setBulkAttributeKey,
    bulkAttributeValue,
    setBulkAttributeValue,
    bulkAttributeMultiple,
    setBulkAttributeMultiple,
    bulkEditPreview,
    bulkOperationId,
    bulkJob,
    bulkApplyReport,
    bulkPresetName,
    setBulkPresetName,
    bulkPresets,
    loadBulkPresets,
    saveBulkPreset,
    loadBulkPreset,
    rollbackBulkOperation,
    retryFailedBulkJob,
    setBulkEditPreview,
    setBulkEditQuantity,
    toggleBulkEditTarget,
    resetBulkEditForm,
    applyBulkEdit,
    previewBulkEdit,
    searchText,
    setSearchText,
    facets,
    setFacets,
    ranges,
    setRanges,
    sort,
    setSort,
    handleLoadInventory,
    handlePatch,
    selectedVariantTab,
    displayData,
    selectableIds,
    selectedCount,
    allSelected,
    toggleOne,
    toggleAll,
    toggleRange,
    selectAllFiltered,
    applyBulkActive,
    resyncSelectedVariants,
    resyncReport,
    setResyncReport,
    toggleBulkDiscountTarget,
    resetBulkDiscountForm,
    applyBulkDiscount,
    exportSelectedVariants,
    exportSelectedVariantsXlsx,
  };
}
import { useVariantPatch } from './use-variant-patch';
