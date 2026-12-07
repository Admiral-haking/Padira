'use client';
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Stack,
  Switch,
  Tab,
  Tabs,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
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
import {
  formatPriceMismatchDetail,
  formatStockMismatchDetail,
  getPriceMismatchDetails,
  getStockMismatchDetails,
} from './variant-stock-mismatch';
import type { VariantResponse } from './type';
import { VariantsPageSummary } from './VariantsPageSummary';
import { VariantMarketplaceDetail } from './VariantMarketplaceDetail';
import { groupVariantsByProduct } from './variant-product-groups';
import VariantsGroupedView from './variants-grouped-view';

import type { useVariantsViewController } from './index.variants-view-controller';
import VariantsAiAssistant from '@/views/admin/inventory-comparison/components/VariantsAiAssistant';

type Model = ReturnType<typeof useVariantsViewController>;

/** Per-marketplace controls, opened from a row's tune button. */
function renderRowDetail(model: Model, item: VariantResponse) {
  if (model.onSelect || model.controlsId !== item._id) return null;
  return (
    <VariantMarketplaceDetail
      variant={item}
      onUpdated={(service, vendorId, barcode, patch) =>
        model.setVariants((prev) => ({
          ...prev,
          data: prev.data.map((v) =>
            v._id !== item._id
              ? v
              : {
                  ...v,
                  [service]: (v[service] ?? []).map(
                    (rec: { vendorId?: string; barcode?: string }) =>
                      rec.vendorId === vendorId && (rec.barcode === barcode || !rec.barcode)
                        ? {
                            ...rec,
                            ...(patch.price !== undefined ? { price: patch.price } : {}),
                            ...(patch.stock !== undefined ? { quantity: patch.stock } : {}),
                            ...(patch.active !== undefined ? { active: patch.active } : {}),
                          }
                        : rec,
                  ),
                },
          ),
        }))
      }
    />
  );
}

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
    sync,
    setSync,
    controlsId,
    setControlsId,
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
    resyncSelectedVariants,
    exportSelectedVariants,
    exportSelectedVariantsXlsx,
    resyncReport,
    setResyncReport,
  } = model;

  const mismatchRows = onSelect
    ? []
    : displayData
        .map((variant) => ({
          variant,
          stockDetails: getStockMismatchDetails(variant),
          priceDetails: getPriceMismatchDetails(variant),
        }))
        .map((row) => ({
          ...row,
          details: [
            ...row.stockDetails.map(formatStockMismatchDetail),
            ...row.priceDetails.map(formatPriceMismatchDetail),
          ],
        }))
        .filter((row) => row.details.length > 0);
  const variantColumns = buildVariantColumns({
    onSelect,
    controlsId,
    setControlsId,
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
  const rowTone = (item: VariantResponse) =>
    !onSelect &&
    (getStockMismatchDetails(item).length > 0 || getPriceMismatchDetails(item).length > 0)
      ? ('critical' as const)
      : undefined;

  return (
    <AdminPage maxWidth={false}>
      {!onSelect && (
        <AdminPageHeader
          icon={<CategoryRoundedIcon />}
          title="مدیریت تنوع محصول"
          subtitle={`${faNumber(displayData.length)} واریانت در این صفحه`}
          actions={
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems="stretch">
              <FormControlLabel
                label="همگام‌سازی با مارکت‌پلیس‌ها"
                sx={{
                  m: 0,
                  maxWidth: '100%',
                  '& .MuiFormControlLabel-label': { whiteSpace: 'normal' },
                }}
                control={<Switch checked={sync} onChange={(_, c) => setSync(c)} />}
              />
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

      {!onSelect && <VariantsPageSummary items={displayData} mismatchCount={mismatchRows.length} />}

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
            onResync={resyncSelectedVariants}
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

      {mismatchRows.length > 0 && (
        <Alert severity="warning">
          <Stack sx={{ gap: 0.75 }}>
            <Typography variant="body2" sx={{ fontWeight: 700 }}>
              {faNumber(mismatchRows.length)} واریانت در این صفحه اختلاف موجودی بین سایت و
              مارکت‌پلیس‌ها دارد. ردیف‌ها با پس‌زمینه قرمز کم‌رنگ مشخص شده‌اند.
            </Typography>
            {mismatchRows.slice(0, 5).map(({ variant, details }) => (
              <Typography key={variant._id} variant="caption" color="text.secondary">
                {variant.displayName}: {details.join(' | ')}
              </Typography>
            ))}
            {mismatchRows.length > 5 && (
              <Typography variant="caption" color="text.secondary">
                و {faNumber(mismatchRows.length - 5)} مورد دیگر در همین صفحه وجود دارد.
              </Typography>
            )}
          </Stack>
        </Alert>
      )}

      {displayMode === 'product' && !onSelect ? (
        <VariantsGroupedView
          groups={productGroups}
          columns={variantColumns}
          getRowTone={rowTone}
          selection={selection}
          loading={loading}
          columnVisibility={model.columnVisibility}
          onColumnVisibilityChange={model.setColumnVisibility}
          renderRowDetail={(item) => renderRowDetail(model, item)}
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
          getRowTone={rowTone}
          loading={loading}
          columnVisibility={model.columnVisibility}
          onColumnVisibilityChange={model.setColumnVisibility}
          caption="فهرست واریانت‌ها"
          // Wider than the other lists: this row carries four inline editors, and
          // squeezing them below this turns every number field into three digits.
          minWidth={onSelect ? 720 : 1280}
          mobileFieldColumns={2}
          selection={selection}
          renderRowDetail={(item) => renderRowDetail(model, item)}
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
      <Dialog
        open={Boolean(resyncReport)}
        onClose={() => setResyncReport(null)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>گزارش ارسال مجدد موجودی</DialogTitle>
        <DialogContent dividers>
          <Stack spacing={1}>
            {resyncReport?.map((item) => (
              <Alert key={item.id} severity={item.pending ? 'info' : item.ok ? 'success' : 'error'}>
                <Typography variant="body2" fontWeight={700}>
                  {item.title}
                </Typography>
                {!item.pending && item.ok && (
                  <Typography variant="caption" display="block">
                    تأییدشده
                  </Typography>
                )}
                {item.pending && (
                  <Typography variant="caption" display="block">
                    {item.status === 'pending_reconciliation'
                      ? 'نیازمند بررسی مجدد؛ نتیجهٔ مقصد هنوز قطعی نیست.'
                      : item.status === 'running'
                        ? 'در حال اجرا؛ نتیجهٔ مقصد در حال بررسی است.'
                        : 'در صف؛ نتیجهٔ مقصد هنوز تأیید نشده است.'}
                    {item.jobId ? ` شناسه پیگیری: ${item.jobId}` : ''}
                    {item.attempts ? ` تلاش ${item.attempts}` : ''}
                  </Typography>
                )}
                {item.progress && (
                  <Typography variant="caption" display="block">
                    پیشرفت: {item.progress.completed ?? 0}/{item.progress.total ?? 0}
                  </Typography>
                )}
                {item.targets?.length ? (
                  <Stack spacing={0.5} sx={{ mt: 0.75 }}>
                    {item.targets.map((target) => (
                      <Typography
                        key={`${target.service}:${target.vendorId}:${target.barcode}`}
                        variant="caption"
                        display="block"
                      >
                        {target.service} / {target.vendorId} / {target.barcode}: {target.status}
                        {target.expectedStock !== undefined
                          ? ` | انتظار ${target.expectedStock}`
                          : ''}
                        {target.observedStock !== undefined
                          ? ` | مشاهده ${target.observedStock}`
                          : ''}
                        {target.error ? ` | ${target.error}` : ''}
                      </Typography>
                    ))}
                  </Stack>
                ) : null}
                {!item.ok && (
                  <Typography variant="caption">
                    {item.error || 'علت نامشخص؛ لاگ سرویس را بررسی کنید.'}
                  </Typography>
                )}
              </Alert>
            ))}
          </Stack>
        </DialogContent>
      </Dialog>

      {renderVariantsDialogs(model)}
    </AdminPage>
  );
}
