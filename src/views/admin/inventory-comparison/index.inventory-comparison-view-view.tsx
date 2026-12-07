'use client';
import {
  Alert,
  Box,
  Button,
  Container,
  FormControl,
  Grid,
  InputAdornment,
  InputLabel,
  LinearProgress,
  MenuItem,
  Paper,
  Select,
  Skeleton,
  Stack,
  TextField,
  Typography,
  Switch,
  FormControlLabel,
} from '@mui/material';
import { Inventory2Rounded, RefreshRounded, SearchRounded, SyncRounded } from '@mui/icons-material';
import Link from 'next/link';
import { useMemo, useState, type ReactNode } from 'react';
import { PageJumper } from '@/components/search/pagination';
import { DataTablePagination } from '@/components/admin/data-table-pagination';
import useRequestCache from '@/hooks/use-request-cache';
import { toast } from 'sonner';
import { adminCardSx } from '@/components/admin/admin-tokens';
import type {
  ServiceName,
  InventoryComparisonItem,
  PaletteColorKey,
} from './inventory-comparison-types';
import {
  colorVar,
  colorAlpha,
  serviceLabels,
  fetcher,
  buildUrl,
} from './inventory-comparison-helpers';
import ComparisonCard from './components/ComparisonCard';
import ComparisonDetailDrawer from './components/ComparisonDetailDrawer';
import { InventoryComparisonStatsGrid } from './components/InventoryComparisonStatsGrid';
import { InventoryComparisonFilters } from './components/InventoryComparisonFilters';
import SyncQueuePanel from '../marketplace-health/components/SyncQueuePanel';
import VariantsAiAssistant from './components/VariantsAiAssistant';
import InventorySyncReportAlert from './components/InventorySyncReportAlert';
import InventoryComparisonTable from './components/InventoryComparisonTable';

import type { useInventoryComparisonViewController } from './index.inventory-comparison-view-controller';

type Model = ReturnType<typeof useInventoryComparisonViewController>;

export function renderInventoryComparisonView(model: Model) {
  const {
    page,
    setPage,
    q,
    setQ,
    debouncedQ,
    setDebouncedQ,
    status,
    setStatus,
    service,
    setService,
    risk,
    setRisk,
    selected,
    setSelected,
    syncingIds,
    setSyncingIds,
    syncReport,
    setSyncReport,
    url,
    data,
    error,
    isLoading,
    isValidating,
    mutate,
    items,
    selectedSet,
    visibleIds,
    allVisibleSelected,
    selectedVisibleIds,
    toggleSelection,
    toggleVisible,
    handleSync,
    syncJobsData,
    syncJobsError,
    syncJobsLoading,
    isRunningSyncQueue,
    handleRunSyncQueue,
    handleRetrySyncJob,
    inventorySyncEnabled,
    inventorySyncControlError,
    isUpdatingInventorySync,
    setInventorySyncEnabled,
    detailItem,
    openDetails,
    closeDetails,
  } = model;
  return (
    <Container maxWidth="xl" sx={{ py: { xs: 3, md: 4 } }}>
      <Stack spacing={3}>
        <Paper
          elevation={0}
          sx={{
            ...adminCardSx,
            p: { xs: 2.5, md: 3.5 },
            borderColor: 'info.main',
          }}
        >
          <Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" gap={2}>
            <Box>
              <Typography variant="overline" color="info.main" sx={{ letterSpacing: 1 }}>
                Unified Inventory
              </Typography>
              <Typography variant="h4" fontWeight={950} sx={{ mt: 0.5 }}>
                مرکز کنترل موجودی و همگام‌سازی
              </Typography>
              <Typography
                variant="body2"
                sx={{ mt: 1, maxWidth: 760, color: 'text.secondary', lineHeight: 1.9 }}
              >
                موجودی اصلی، رزروشده و قابل فروش را کنار دیجی‌کالا، اسنپ و باسلام مدیریت کنید؛
                اختلاف‌ها را پیدا و به‌صورت تکی یا گروهی همگام‌سازی کنید و صف ارسال را نیز از
                همین‌جا کنترل کنید.
              </Typography>
            </Box>
            <Button
              variant="contained"
              color="inherit"
              startIcon={isValidating ? <SyncRounded /> : <RefreshRounded />}
              onClick={() => void mutate()}
              sx={{
                alignSelf: { xs: 'stretch', md: 'center' },
                color: 'info.main',
                borderRadius: 2,
                fontWeight: 900,
              }}
            >
              به‌روزرسانی
            </Button>
          </Stack>
          <Box
            sx={{
              mt: 2,
              px: 1.5,
              py: 1,
              borderRadius: 2,
              bgcolor: 'rgba(255,255,255,0.12)',
              border: '1px solid rgba(255,255,255,0.22)',
            }}
          >
            <FormControlLabel
              control={
                <Switch
                  checked={inventorySyncEnabled}
                  disabled={isUpdatingInventorySync}
                  onChange={(_, checked) => void setInventorySyncEnabled(checked)}
                  color="success"
                />
              }
              label={
                <Box>
                  <Typography fontWeight={900}>سینک موجودی مارکت‌پلیس‌ها</Typography>
                  <Typography variant="caption" sx={{ opacity: 0.82 }}>
                    {inventorySyncEnabled
                      ? 'فعال است: تغییرات موجودی به/از مارکت‌پلیس‌ها همگام می‌شود.'
                      : 'متوقف است: سفارش‌ها خوانده می‌شوند، اما موجودی سایت و مارکت‌پلیس‌ها تغییر نمی‌کند.'}
                  </Typography>
                </Box>
              }
              sx={{ alignItems: 'flex-start', m: 0 }}
            />
          </Box>
        </Paper>
        <VariantsAiAssistant variantId={selected[0]} />

        {inventorySyncControlError ? (
          <Alert severity="warning">دریافت وضعیت کلید سینک موجودی ناموفق بود.</Alert>
        ) : null}

        {error ? (
          <Alert
            severity="error"
            action={<Button onClick={() => void mutate()}>تلاش دوباره</Button>}
          >
            {error instanceof Error ? error.message : 'دریافت مقایسه موجودی ناموفق بود.'}
          </Alert>
        ) : null}

        {syncJobsError ? (
          <Alert severity="warning">
            {syncJobsError instanceof Error
              ? syncJobsError.message
              : 'دریافت وضعیت صف همگام‌سازی ناموفق بود.'}
          </Alert>
        ) : null}

        {!inventorySyncEnabled ? (
          <Alert severity="info">
            سینک موجودی متوقف است. اجرای صف همچنان سفارش‌های جدید را می‌خواند، اما jobهای موجودی و
            همگام‌سازی دستی تا فعال‌شدن دوبارهٔ این کلید، هیچ تغییری در موجودی ایجاد نمی‌کنند.
          </Alert>
        ) : null}

        <SyncQueuePanel
          data={syncJobsData?.data}
          isLoading={syncJobsLoading}
          isRunning={isRunningSyncQueue}
          onRun={() => void handleRunSyncQueue()}
          onRetry={(jobId) => void handleRetrySyncJob(jobId)}
        />

        <InventoryComparisonStatsGrid
          stats={data?.stats}
          variant="ghalb"
          onFilter={({ status: nextStatus, service: nextService }) => {
            setStatus(nextStatus);
            setService(nextService ?? '');
            setPage(1);
          }}
        />

        <InventoryComparisonFilters
          q={q}
          service={service}
          status={status}
          risk={risk}
          selectedCount={selected.length}
          resultCount={data?.pagination.total ?? 0}
          syncing={syncingIds.length > 0}
          inventorySyncEnabled={inventorySyncEnabled}
          onQueryChange={setQ}
          onServiceChange={setService}
          onStatusChange={setStatus}
          onRiskChange={setRisk}
          onReset={() => {
            setPage(1);
            setSelected([]);
          }}
          onSync={() => void handleSync(selected)}
        />

        {syncReport ? (
          <InventorySyncReportAlert
            report={syncReport}
            syncing={syncingIds.length > 0}
            onClose={() => setSyncReport(null)}
            onRetry={(variantIds) => void handleSync(variantIds)}
          />
        ) : null}

        {(isLoading || isValidating) && <LinearProgress />}

        <Alert
          severity="info"
          sx={{
            borderRadius: 3,
            bgcolor: 'rgba(var(--mui-palette-info-mainChannel) / 0.08)',
            border: '1px solid rgba(var(--mui-palette-info-mainChannel) / 0.18)',
          }}
        >
          فرمول سایت: «موجودی اصلی − مجموع رزروها = باقی‌مانده قابل فروش». برای شعبه رزروشده
          دیجی‌کالا فقط دو مقدار قابل قبول است: باقی‌مانده (رزرو کسر شده) یا باقی‌مانده + رزرو (رزرو
          هنوز روی موجودی فروشنده است). مقدار میانی اختلاف محسوب می‌شود.
        </Alert>

        {isLoading ? (
          <Stack spacing={1}>
            {Array.from({ length: 8 }).map((_, index) => (
              <Paper
                key={index}
                elevation={0}
                sx={{ p: 1.5, border: 1, borderColor: 'divider', borderRadius: 2 }}
              >
                <Stack direction="row" gap={1.5} alignItems="center">
                  <Skeleton variant="rounded" width={48} height={48} />
                  <Stack flex={1} spacing={0.8}>
                    <Skeleton variant="text" width="48%" />
                    <Skeleton variant="text" width="28%" />
                  </Stack>
                  <Skeleton variant="rounded" width={260} height={36} />
                </Stack>
              </Paper>
            ))}
          </Stack>
        ) : (
          <>
            {/* Phone: the 1520px table becomes a card list with the same row state. */}
            <Stack spacing={1.25} sx={{ display: { xs: 'flex', lg: 'none' } }}>
              {items.map((item) => (
                <ComparisonCard
                  key={item.variantId}
                  item={item}
                  selected={selectedSet.has(item.variantId)}
                  syncing={syncingIds.includes(item.variantId)}
                  onToggleSelect={toggleSelection}
                  onOpenDetails={openDetails}
                  onSync={(variantId) => void handleSync([variantId])}
                />
              ))}
              {!items.length ? (
                <Alert severity="info">نتیجه‌ای برای نمایش وجود ندارد.</Alert>
              ) : null}
            </Stack>
            <InventoryComparisonTable
              items={items}
              selectedSet={selectedSet}
              selectedVisibleIds={selectedVisibleIds}
              allVisibleSelected={allVisibleSelected}
              syncingIds={syncingIds}
              onToggleVisible={toggleVisible}
              onToggleSelection={toggleSelection}
              onSync={(variantId) => void handleSync([variantId])}
              onOpenDetails={openDetails}
            />
          </>
        )}

        <ComparisonDetailDrawer
          item={detailItem}
          syncing={detailItem ? syncingIds.includes(detailItem.variantId) : false}
          onClose={closeDetails}
          onSync={(variantId) => void handleSync([variantId])}
        />

        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          alignItems="center"
          justifyContent="space-between"
          gap={1.5}
        >
          <Typography variant="caption" color="text.secondary">
            همگام‌سازی، باقی‌مانده قابل‌فروش ثبت‌شده در سایت را مبنا قرار می‌دهد. ردیف‌های دارای
            خطای محاسبه یا رزرو اضافه تا زمان اصلاح قابل ارسال نیستند.
          </Typography>
          <DataTablePagination
            page={page}
            pageSize={data?.pagination.limit ?? 1}
            total={data?.pagination.total ?? 0}
            onPageChange={(nextPage) => {
              setPage(nextPage);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
          <PageJumper
            pages={data?.pagination.totalPages ?? 1}
            onJump={(p) => {
              setPage(p);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        </Stack>
      </Stack>
    </Container>
  );
}
