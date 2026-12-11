'use client';
import { LayoutList, Package } from 'lucide-react';

import AppPagination from '@/components/search/pagination';
import AdminDataList from '@/components/admin/data-list';
import { AdminEmptyState, AdminPage, AdminPageHeader } from '@/components/admin/page-shell';
import { AdminBulkBar } from '@/components/admin/toolbars';
import { faNumber } from '@/components/admin/admin-tokens';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';

import { buildVariantColumns } from './variants-columns';
import { renderVariantsDialogs } from './variants-dialogs';
import { renderVariantsFilters } from './variants-filters';
import { VariantsBulkActions } from './variants-bulk-actions';
import type { VariantResponse } from './type';
import { VariantsPageSummary } from './VariantsPageSummary';
import { groupVariantsByProduct } from './variant-product-groups';
import VariantsGroupedView from './variants-grouped-view';

import type { useVariantsViewController } from './index.variants-view-controller';
import VariantsAiAssistant from '@/views/admin/inventory-comparison/components/VariantsAiAssistant';

type Model = ReturnType<typeof useVariantsViewController>;

export function renderVariantsView(
  model: Model,
  assistantVariant: VariantResponse | null = null,
  setAssistantVariant: (variant: VariantResponse | null) => void = () => undefined,
) {
  const {
    onSelect,
    page,
    setPage,
    loading,
    variantsHard,
    tab,
    setTab,
    displayMode,
    setDisplayMode,
    selectedIds,
    setSelectedIds,
    bulkBusy,
    setBulkConfirm,
    setBulkDiscountOpen,
    setBulkEditOpen,
    handlePatch,
    selectedVariantTab,
    displayData,
    selectableIds,
    selectedCount,
    toggleOne,
    toggleAll,
    toggleRange,
    selectAllFiltered,
    applyBulkActive,
    exportSelectedVariants,
    exportSelectedVariantsXlsx,
  } = model;
  const variantColumns = buildVariantColumns({
    onSelect,
    handlePatch,
    onAskAssistant: onSelect ? undefined : setAssistantVariant,
  });
  const productGroups = displayMode === 'product' ? groupVariantsByProduct(displayData) : [];
  const selection = onSelect
    ? undefined
    : {
        selectedIds,
        selectableIds,
        onToggle: toggleOne,
        onToggleAll: toggleAll,
        onToggleRange: toggleRange,
        getLabel: (id: string) =>
          `انتخاب ${displayData.find((v) => v._id === id)?.displayName ?? 'واریانت'}`,
      };
  const emptyState = (
    <AdminEmptyState
      icon={<Package aria-hidden="true" className="size-[1em]" />}
      title="واریانتی با این فیلترها پیدا نشد"
      description="فیلترها را پاک کنید یا عبارت جست‌وجو را کوتاه‌تر کنید."
    />
  );
  return (
    <AdminPage maxWidth={false}>
      {!onSelect && (
        <AdminPageHeader
          icon={<Package aria-hidden="true" />}
          title="مدیریت تنوع محصول"
          subtitle={`${faNumber(displayData.length)} واریانت در این صفحه`}
          actions={
            <div
              role="group"
              aria-label="نحوه نمایش تنوع‌ها"
              className="inline-flex items-center gap-1 rounded-lg bg-muted p-1"
            >
              <Button
                type="button"
                size="sm"
                variant={displayMode === 'variant' ? 'secondary' : 'ghost'}
                aria-pressed={displayMode === 'variant'}
                aria-label="نمایش واریانتی"
                onClick={() => setDisplayMode('variant')}
              >
                <LayoutList aria-hidden="true" className="size-4" />
                واریانتی
              </Button>
              <Button
                type="button"
                size="sm"
                variant={displayMode === 'product' ? 'secondary' : 'ghost'}
                aria-pressed={displayMode === 'product'}
                aria-label="نمایش محصولی"
                onClick={() => setDisplayMode('product')}
              >
                <Package aria-hidden="true" className="size-4" />
                محصولی
              </Button>
            </div>
          }
        />
      )}

      {!onSelect && <VariantsPageSummary items={displayData} />}

      {!onSelect && (
        <VariantsAiAssistant
          variantId={assistantVariant?._id}
          barcode={assistantVariant?.barcode}
          variantIds={displayData.map((variant) => variant._id)}
        />
      )}

      {renderVariantsFilters(model)}

      {!onSelect && (
        <AdminBulkBar
          count={selectedCount}
          noun="واریانت"
          onClear={() => setSelectedIds(new Set())}
        >
          <VariantsBulkActions
            busy={bulkBusy}
            selectedCount={selectedCount}
            onSelectAllFiltered={selectAllFiltered}
            onExport={exportSelectedVariants}
            onExportXlsx={exportSelectedVariantsXlsx}
            onOpenEdit={() => setBulkEditOpen(true)}
            onApplyActive={applyBulkActive}
            onOpenConfirm={setBulkConfirm}
          />
        </AdminBulkBar>
      )}

      {!!onSelect && (
        <Tabs
          value={String(tab)}
          onValueChange={(value) => setTab(Number(value))}
          className="min-w-0"
        >
          <TabsList
            aria-label="صفحه نتایج واریانت‌ها"
            className="h-auto w-full justify-start overflow-x-auto sm:w-fit"
          >
            {variantsHard.map((_, i) => (
              <TabsTrigger key={i} value={String(i)} className="shrink-0">
                نتایج {faNumber(i + 1)}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      )}

      {displayMode === 'product' && !onSelect ? (
        <VariantsGroupedView
          groups={productGroups}
          columns={variantColumns}
          selection={selection}
          loading={loading}
          columnVisibility={model.columnVisibility}
          onColumnVisibilityChange={model.setColumnVisibility}
          emptyState={emptyState}
          footer={
            selectedVariantTab.pagination.totalPages > 1 ? (
              <div className="flex justify-center overflow-x-auto">
                <AppPagination
                  page={page}
                  pages={selectedVariantTab.pagination.totalPages}
                  onChange={setPage}
                />
              </div>
            ) : undefined
          }
        />
      ) : (
        <AdminDataList
          columns={variantColumns}
          rows={displayData}
          getRowKey={(item) => item._id}
          loading={loading}
          columnVisibility={model.columnVisibility}
          onColumnVisibilityChange={model.setColumnVisibility}
          caption="فهرست واریانت‌ها"
          // Wider than the other lists: this row carries four inline editors, and
          // squeezing them below this turns every number field into three digits.
          minWidth={onSelect ? 720 : 1280}
          mobileFieldColumns={2}
          selection={selection}
          emptyState={emptyState}
          footer={
            selectedVariantTab.pagination.totalPages > 1 ? (
              <div className="flex justify-center overflow-x-auto">
                <AppPagination
                  page={page}
                  pages={selectedVariantTab.pagination.totalPages}
                  onChange={setPage}
                />
              </div>
            ) : undefined
          }
        />
      )}
      {renderVariantsDialogs(model)}
    </AdminPage>
  );
}
