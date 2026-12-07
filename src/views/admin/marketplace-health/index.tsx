'use client';

import { axiosRequest } from '@/utils/axios-request';
import { Alert, Container, Grid, LinearProgress, Stack } from '@mui/material';
import { useState } from 'react';
import { toast } from 'sonner';
import useRequestCache from '@/hooks/use-request-cache';

import HealthCard from './components/HealthCard';
import HealthSummaryGrid from './components/HealthSummaryGrid';
import MarketplaceHealthHero from './components/MarketplaceHealthHero';
import RetryTrend from './components/RetryTrend';
import SyncQueuePanel from './components/SyncQueuePanel';
import { fetcher, fetchSyncJobs } from './marketplace-health-helpers';

export default function MarketplaceHealthView() {
  const { data, error, isLoading, isValidating, mutate } = useRequestCache(
    '/api/admin/marketplace-health',
    fetcher,
    { refreshInterval: 60_000 },
  );
  const {
    data: syncJobsData,
    error: syncJobsError,
    isLoading: syncJobsLoading,
    mutate: mutateSyncJobs,
  } = useRequestCache('/api/admin/sync-jobs', fetchSyncJobs, { refreshInterval: 30_000 });
  const [isRunningSync, setIsRunningSync] = useState(false);
  const [isSyncingFrozen, setIsSyncingFrozen] = useState(false);
  const result = data?.data;

  async function handleRunSyncQueue() {
    setIsRunningSync(true);
    try {
      const response = await axiosRequest('/api/admin/sync-jobs', {
        method: 'POST',
        credentials: 'include',
      });
      if (!response.ok) {
        const text = await response.text().catch(() => '');
        throw new Error(text || 'اجرای صف همگام‌سازی ناموفق بود.');
      }
      toast.success('صف همگام‌سازی اجرا شد.');
      await Promise.all([mutateSyncJobs(), mutate()]);
    } catch (syncError) {
      toast.error(
        syncError instanceof Error ? syncError.message : 'اجرای صف همگام‌سازی ناموفق بود.',
      );
    } finally {
      setIsRunningSync(false);
    }
  }

  async function handleRetrySyncJob(jobId: string) {
    try {
      const response = await axiosRequest('/api/admin/sync-jobs', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jobId }),
      });
      if (!response.ok) throw new Error('تلاش دوبارهٔ job ناموفق بود.');
      toast.success('job دوباره در صف قرار گرفت.');
      await mutateSyncJobs();
    } catch (syncError) {
      toast.error(syncError instanceof Error ? syncError.message : 'تلاش دوباره ناموفق بود.');
    }
  }

  async function handleSyncFrozenListings() {
    setIsSyncingFrozen(true);
    try {
      const response = await axiosRequest('/api/admin/marketplace-health', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'sync-frozen-listings', limit: 200 }),
      });
      if (!response.ok) {
        const text = await response.text().catch(() => '');
        throw new Error(text || 'صفر کردن موجودی ردیف‌های قفل‌شده ناموفق بود.');
      }
      const payload = (await response.json().catch(() => null)) as {
        result?: { variants?: number; attempted?: number; failed?: number };
      } | null;
      const attempted = payload?.result?.attempted ?? 0;
      const failed = payload?.result?.failed ?? 0;
      if (failed > 0) {
        toast.warning(
          `${attempted.toLocaleString('fa-IR')} درخواست ارسال شد، ${failed.toLocaleString('fa-IR')} مورد ناموفق بود.`,
        );
      } else {
        toast.success('موجودی ردیف‌های قفل‌شده در مارکت‌پلیس‌ها صفر شد.');
      }
      await Promise.all([mutate(), mutateSyncJobs()]);
    } catch (syncError) {
      toast.error(
        syncError instanceof Error
          ? syncError.message
          : 'صفر کردن موجودی ردیف‌های قفل‌شده ناموفق بود.',
      );
    } finally {
      setIsSyncingFrozen(false);
    }
  }

  return (
    <Container maxWidth="xl" sx={{ py: { xs: 3, md: 4 } }}>
      <Stack spacing={3}>
        <MarketplaceHealthHero
          generatedAt={result?.generatedAt}
          isValidating={isValidating}
          isSyncingFrozen={isSyncingFrozen}
          onRefresh={() => void mutate()}
          onSyncFrozen={() => void handleSyncFrozenListings()}
        />

        {error ? (
          <Alert severity="error">
            {error instanceof Error ? error.message : 'دریافت داده‌های سلامت ناموفق بود.'}
          </Alert>
        ) : null}

        {syncJobsError ? (
          <Alert severity="warning">
            {syncJobsError instanceof Error
              ? syncJobsError.message
              : 'دریافت وضعیت صف همگام‌سازی ناموفق بود.'}
          </Alert>
        ) : null}

        {isLoading ? <LinearProgress /> : null}

        {result ? (
          <>
            <HealthSummaryGrid summary={result.summary} />
            <RetryTrend trend={result.retryTrend} />

            <SyncQueuePanel
              data={syncJobsData?.data}
              isLoading={syncJobsLoading}
              isRunning={isRunningSync}
              onRun={handleRunSyncQueue}
              onRetry={handleRetrySyncJob}
            />

            <Grid container spacing={2}>
              {result.services.map((item) => (
                <Grid key={item.id} size={{ xs: 12, md: 6, xl: 3 }}>
                  <HealthCard item={item} />
                </Grid>
              ))}
            </Grid>
          </>
        ) : null}
      </Stack>
    </Container>
  );
}
