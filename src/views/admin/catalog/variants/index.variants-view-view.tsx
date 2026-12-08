'use client';
import { Box, Button, Stack, Tab, Tabs, ToggleButton, ToggleButtonGroup } from '@mui/material';
import CategoryRoundedIcon from '@mui/icons-material/CategoryRounded';
import Inventory2RoundedIcon from '@mui/icons-material/Inventory2Rounded';
import ViewListRoundedIcon from '@mui/icons-material/ViewListRounded';

import AppPagination from '@/components/search/pagination';
import AdminDataList from '@/components/admin/data-list';
import { AdminEmptyState, AdminPage, AdminPageHeader } from '@/components/admin/page-shell';
import { AdminBulkBar } from '@/components/admin/toolbars';
import { faNumber } from '@/components/admin/admin-tokens';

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
      icon={<Inventory2RoundedIcon fontSize="inherit" />}
      title="واریانتی با این فیلترها پیدا نشد"
      description="فیلترها را پاک کنید یا عبارت جست‌وجو را کوتاه‌تر کنید."
    />
  );
  return (
    <AdminPage maxWidth={false}>
      {!onSelect && (
        <AdminPageHeader
          icon={<CategoryRoundedIcon />}
          title="مدیریت تنوع محصول"
          subtitle={`${faNumber(displayData.length)} واریانت در این صفحه`}
          actions={
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems="stretch">
              <ToggleButtonGroup
                exclusive
                size="small"
                value={displayMode}
                onChange={(_, value) => {
                  if (value) setDisplayMode(value);
                }}
                aria-label="نحوه نمایش تنوع‌ها"
                sx={{ alignSelf: { xs: 'stretch', sm: 'center' } }}
              >
                <ToggleButton value="variant" aria-label="نمایش واریانتی">
                  <ViewListRoundedIcon fontSize="small" sx={{ mr: 0.5 }} />
                  واریانتی
                </ToggleButton>
                <ToggleButton value="product" aria-label="نمایش محصولی">
                  <CategoryRoundedIcon fontSize="small" sx={{ mr: 0.5 }} />
                  محصولی
                </ToggleButton>
              </ToggleButtonGroup>
            </Stack>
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
          value={tab}
          onChange={(_, v) => setTab(v)}
          variant="scrollable"
          scrollButtons="auto"
          sx={{ minWidth: 0, '& .MuiTabs-scroller': { overflowX: 'auto !important' } }}
        >
          {variantsHard.map((_, i) => (
            <Tab key={i} label={`نتایج ${faNumber(i + 1)}`} value={i} />
          ))}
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
              <Box sx={{ display: 'flex', justifyContent: 'center', overflowX: 'auto' }}>
                <AppPagination
                  page={page}
                  pages={selectedVariantTab.pagination.totalPages}
                  onChange={setPage}
                />
              </Box>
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
              <Box sx={{ display: 'flex', justifyContent: 'center', overflowX: 'auto' }}>
                <AppPagination
                  page={page}
                  pages={selectedVariantTab.pagination.totalPages}
                  onChange={setPage}
                />
              </Box>
            ) : undefined
          }
        />
      )}
      {renderVariantsDialogs(model)}
    </AdminPage>
  );
}
