'use client';
import { useCallback, useEffect, useState } from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import { CheckCircleRounded, SyncRounded } from '@mui/icons-material';
import { toast } from 'sonner';
import type { StoreInvoice, StoreInvoiceType } from '../types';
import { api, tomanAmount, faDate } from '../utils';
import { SearchBar } from '../components';
import { InvoiceDetailDialog, SyncInvoicePanel } from './StoreInvoicesTab';

import type { useStoreInvoicesTabController } from './StoreInvoicesTab.store-invoices-tab-controller';

type Model = ReturnType<typeof useStoreInvoicesTabController>;

export function renderStoreInvoicesTab(model: Model) {
  const {
    rows,
    setRows,
    loading,
    setLoading,
    filter,
    setFilter,
    typeFilter,
    setTypeFilter,
    q,
    setQ,
    page,
    setPage,
    pager,
    setPager,
    syncedTotal,
    setSyncedTotal,
    summary,
    setSummary,
    busyId,
    setBusyId,
    bulkBusy,
    setBulkBusy,
    bulkJob,
    setBulkJob,
    syncAllBusy,
    setSyncAllBusy,
    detail,
    setDetail,
    load,
    bulkSync,
    syncAllEligible,
    syncOne,
    resetSyncFailure,
  } = model;
  const progress = bulkJob?.progress;
  const progressTotal = Number(progress?.total ?? bulkJob?.result?.processed ?? 0);
  const progressDone = Number(progress?.completed ?? bulkJob?.result?.processed ?? 0);
  const progressPercent = progressTotal
    ? Math.min(100, Math.round((progressDone / progressTotal) * 100))
    : 0;
  const bulkResults = Array.isArray(bulkJob?.result?.results) ? bulkJob.result.results : [];
  return (
    <Stack spacing={2}>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={1.5}
        alignItems={{ sm: 'center' }}
        justifyContent="space-between"
      >
        <Stack spacing={1}>
          <Stack direction="row" spacing={1} flexWrap="wrap">
            {(['all', 'pending', 'synced'] as const).map((f) => (
              <Chip
                key={f}
                label={f === 'all' ? 'همه' : f === 'pending' ? 'ثبت‌نشده' : 'ثبت‌شده در هلو'}
                color={filter === f ? 'primary' : 'default'}
                variant={filter === f ? 'filled' : 'outlined'}
                onClick={() => {
                  setPage(1);
                  setFilter(f);
                }}
                size="small"
              />
            ))}
          </Stack>
          <Stack direction="row" spacing={1} flexWrap="wrap">
            {(['all', 'sale', 'return', 'marketplace', 'marketplace-return'] as const).map((t) => (
              <Chip
                key={t}
                label={
                  t === 'all'
                    ? 'همه انواع'
                    : t === 'sale'
                      ? 'فروش سایت'
                      : t === 'return'
                        ? 'برگشت'
                        : t === 'marketplace'
                          ? 'فروش مارکت‌پلیس'
                          : 'برگشت مارکت‌پلیس'
                }
                color={typeFilter === t ? 'secondary' : 'default'}
                variant={typeFilter === t ? 'filled' : 'outlined'}
                onClick={() => {
                  setPage(1);
                  setTypeFilter(t);
                }}
                size="small"
              />
            ))}
          </Stack>
        </Stack>
        <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap">
          <Typography variant="caption" color="text.secondary">
            {syncedTotal.toLocaleString('fa-IR')} فاکتور تا کنون در هلو ثبت شده
          </Typography>
          <Button
            size="small"
            variant="contained"
            color="primary"
            startIcon={
              syncAllBusy ? (
                <CircularProgress size={14} color="inherit" />
              ) : (
                <SyncRounded fontSize="small" />
              )
            }
            onClick={syncAllEligible}
            disabled={syncAllBusy || bulkBusy}
          >
            ثبت همه قابل ثبت‌ها
          </Button>
          <Button
            size="small"
            variant="outlined"
            color="secondary"
            startIcon={
              bulkBusy ? (
                <CircularProgress size={14} color="inherit" />
              ) : (
                <SyncRounded fontSize="small" />
              )
            }
            onClick={bulkSync}
            disabled={bulkBusy || syncAllBusy}
          >
            ثبت دسته‌ای (۲۵ تای بعدی)
          </Button>
        </Stack>
      </Stack>

      {bulkJob ? (
        <Card
          variant="outlined"
          sx={{
            borderRadius: 1,
            borderColor: bulkJob.status === 'running' ? 'info.main' : 'divider',
            bgcolor: 'background.paper',
          }}
        >
          <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
            <Stack spacing={1.25}>
              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                justifyContent="space-between"
                spacing={1}
              >
                <Stack direction="row" spacing={1} alignItems="center">
                  {bulkJob.status === 'running' || bulkJob.status === 'queued' ? (
                    <CircularProgress size={18} />
                  ) : (
                    <CheckCircleRounded
                      color={bulkJob.status === 'succeeded' ? 'success' : 'warning'}
                    />
                  )}
                  <Typography fontWeight={800}>ارسال گروهی فاکتورها به هلو</Typography>
                  <Chip
                    size="small"
                    color={
                      bulkJob.status === 'succeeded'
                        ? 'success'
                        : bulkJob.status === 'failed'
                          ? 'error'
                          : 'info'
                    }
                    label={
                      bulkJob.status === 'queued'
                        ? 'در صف'
                        : bulkJob.status === 'running'
                          ? 'در حال ارسال'
                          : bulkJob.status === 'succeeded'
                            ? 'تمام شد'
                            : 'پایان با خطا'
                    }
                  />
                </Stack>
                {['succeeded', 'failed', 'cancelled'].includes(bulkJob.status) ? (
                  <Button size="small" onClick={() => setBulkJob(null)}>
                    بستن نتیجه
                  </Button>
                ) : (
                  <Typography variant="caption" color="text.secondary">
                    پنجره را ببندید؛ ارسال در پس‌زمینه ادامه دارد.
                  </Typography>
                )}
              </Stack>
              <Box sx={{ height: 8, bgcolor: 'action.hover', borderRadius: 4, overflow: 'hidden' }}>
                <Box
                  sx={{
                    width: `${progressPercent}%`,
                    height: '100%',
                    bgcolor: bulkJob.status === 'failed' ? 'error.main' : 'info.main',
                    transition: 'width .3s',
                  }}
                />
              </Box>
              <Stack direction="row" spacing={2} flexWrap="wrap">
                <Typography variant="body2">
                  {progressDone.toLocaleString('fa-IR')} از {progressTotal.toLocaleString('fa-IR')}{' '}
                  فاکتور بررسی شد
                </Typography>
                <Typography variant="body2" color="success.main">
                  موفق:{' '}
                  {Number(progress?.succeeded ?? bulkJob.result?.succeeded ?? 0).toLocaleString(
                    'fa-IR',
                  )}
                </Typography>
                <Typography variant="body2" color="error.main">
                  ناموفق: {Number(progress?.failed ?? 0).toLocaleString('fa-IR')}
                </Typography>
              </Stack>
              {bulkResults.some((item: any) => item && item.ok === false) ? (
                <Typography variant="caption" color="error.main">
                  فاکتورهای ناموفق در جدول پایین با دلیل خطا قابل مشاهده و ارسال مجدد هستند.
                </Typography>
              ) : null}
            </Stack>
          </CardContent>
        </Card>
      ) : null}

      {summary ? (
        <Stack
          direction={{ xs: 'column', md: 'row' }}
          spacing={1}
          sx={{
            display: 'grid',
            gridTemplateColumns: {
              xs: '1fr',
              sm: 'repeat(2, minmax(0, 1fr))',
              lg: 'repeat(4, minmax(0, 1fr))',
            },
          }}
        >
          {[
            { label: 'ثبت‌نشده قابل اقدام', value: summary.pending, color: 'warning' as const },
            { label: 'ثبت‌شده در هلو', value: summary.synced, color: 'success' as const },
            { label: 'غیرقابل ثبت/ردشده', value: summary.skipped, color: 'default' as const },
            {
              label: 'مبلغ معطل',
              value: tomanAmount(summary.pendingAmount),
              color: 'info' as const,
            },
          ].map((item) => (
            <Card key={item.label} variant="outlined" sx={{ borderRadius: 1 }}>
              <CardContent sx={{ py: 1.5, '&:last-child': { pb: 1.5 } }}>
                <Typography variant="caption" color="text.secondary">
                  {item.label}
                </Typography>
                <Typography variant="h6" fontWeight={900}>
                  {typeof item.value === 'number' ? item.value.toLocaleString('fa-IR') : item.value}
                </Typography>
              </CardContent>
            </Card>
          ))}
          {summary.oldestPendingAt ? (
            <Typography variant="caption" color="text.secondary" sx={{ gridColumn: '1 / -1' }}>
              قدیمی‌ترین فاکتور معطل: {faDate(summary.oldestPendingAt)} | فروش سایت:{' '}
              {summary.pendingSale.toLocaleString('fa-IR')}، برگشت:{' '}
              {summary.pendingReturn.toLocaleString('fa-IR')}، فروش مارکت‌پلیس:{' '}
              {summary.pendingMarketplace.toLocaleString('fa-IR')}، برگشت مارکت‌پلیس:{' '}
              {summary.pendingMarketplaceReturn.toLocaleString('fa-IR')}
            </Typography>
          ) : null}
        </Stack>
      ) : null}

      <SearchBar
        value={q}
        onChange={setQ}
        onSearch={() => {
          setPage(1);
          load();
        }}
        loading={loading}
        placeholder="شماره فاکتور، نام یا موبایل مشتری"
      />
      <Divider />

      {loading ? (
        <Box textAlign="center" py={4}>
          <CircularProgress size={28} />
        </Box>
      ) : !rows.length ? (
        <Typography color="text.secondary" textAlign="center" py={4}>
          فاکتوری برای نمایش نیست.
        </Typography>
      ) : (
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow sx={{ '& th': { fontWeight: 700 } }}>
                <TableCell>نوع / پلتفرم</TableCell>
                <TableCell>شماره</TableCell>
                <TableCell>مشتری</TableCell>
                <TableCell>مبلغ (تومان)</TableCell>
                <TableCell>تاریخ</TableCell>
                <TableCell>وضعیت هلو</TableCell>
                <TableCell align="center">عملیات</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.id} hover>
                  <TableCell>
                    <Stack spacing={0.25}>
                      <Chip
                        size="small"
                        variant="outlined"
                        color={
                          r.type === 'return'
                            ? 'error'
                            : r.type === 'marketplace-return'
                              ? 'warning'
                              : r.type === 'marketplace'
                                ? 'info'
                                : 'default'
                        }
                        label={
                          r.type === 'return'
                            ? 'برگشت'
                            : r.type === 'marketplace-return'
                              ? 'برگشت مارکت‌پلیس'
                              : r.type === 'marketplace'
                                ? 'مارکت‌پلیس'
                                : 'فروش سایت'
                        }
                        sx={{ width: 'fit-content' }}
                      />
                      <Typography variant="caption" color="text.secondary">
                        {r.channel}
                      </Typography>
                    </Stack>
                  </TableCell>
                  <TableCell sx={{ fontFamily: 'monospace' }}>{r.number}</TableCell>
                  <TableCell>
                    <Typography variant="body2">{r.customer}</Typography>
                    {r.phone && (
                      <Typography variant="caption" color="text.secondary">
                        {r.phone}
                      </Typography>
                    )}
                  </TableCell>
                  <TableCell>{tomanAmount(r.amount)}</TableCell>
                  <TableCell>
                    <Typography variant="caption" color="text.secondary">
                      {faDate(r.createdAt)}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    {r.synced ? (
                      <Stack spacing={0.25}>
                        <Chip
                          size="small"
                          color="success"
                          icon={<CheckCircleRounded />}
                          label={`ثبت‌شده${r.holooNumber ? ` • فاکتور ${r.holooNumber}` : ''}`}
                          sx={{ width: 'fit-content' }}
                        />
                        {r.syncedAt && (
                          <Typography variant="caption" color="text.secondary">
                            {faDate(new Date(r.syncedAt).toISOString())}
                          </Typography>
                        )}
                      </Stack>
                    ) : r.skipped ? (
                      <Chip
                        size="small"
                        color="default"
                        variant="outlined"
                        label={`ردشده${r.skipReason ? `: ${r.skipReason}` : ''}`}
                      />
                    ) : (
                      <Stack spacing={0.35} alignItems="center">
                        <Chip
                          size="small"
                          color={r.lastError?.retryExhausted ? 'error' : 'warning'}
                          variant="outlined"
                          label={r.lastError?.retryExhausted ? 'نیازمند بررسی دستی' : 'ثبت‌نشده'}
                        />
                        {/* A pending row with a recorded failure is not "not tried
                            yet" — show why the last attempt was rejected. */}
                        {r.lastError ? (
                          <Tooltip title={r.lastError.message} arrow>
                            <Typography
                              variant="caption"
                              color="error.main"
                              sx={{
                                maxWidth: 180,
                                whiteSpace: 'normal',
                                cursor: 'help',
                              }}
                            >
                              {r.lastError.message}
                              {r.lastError.attempts > 1
                                ? ` (${r.lastError.attempts.toLocaleString('fa-IR')} تلاش)`
                                : ''}
                            </Typography>
                          </Tooltip>
                        ) : null}
                      </Stack>
                    )}
                  </TableCell>
                  <TableCell align="center">
                    <Stack direction="row" spacing={0.5} justifyContent="center">
                      <Button size="small" variant="text" onClick={() => setDetail(r)}>
                        اقلام
                      </Button>
                      <Button
                        size="small"
                        variant={r.synced ? 'text' : 'contained'}
                        startIcon={
                          busyId === r.id ? (
                            <CircularProgress size={14} color="inherit" />
                          ) : (
                            <SyncRounded fontSize="small" />
                          )
                        }
                        onClick={() => syncOne(r)}
                        disabled={busyId === r.id}
                      >
                        {r.synced ? 'ثبت مجدد' : 'ثبت در هلو'}
                      </Button>
                      {r.lastError ? (
                        <Button
                          size="small"
                          variant="outlined"
                          color={r.lastError.retryExhausted ? 'warning' : 'inherit'}
                          onClick={() => resetSyncFailure(r)}
                          disabled={busyId === `reset:${r.id}`}
                        >
                          {busyId === `reset:${r.id}` ? 'در حال ریست...' : 'بازگرداندن به صف'}
                        </Button>
                      ) : null}
                    </Stack>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {pager.totalPages > 1 && (
        <Stack direction="row" spacing={1} justifyContent="center" alignItems="center">
          <Button
            size="small"
            disabled={page <= 1 || loading}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            قبلی
          </Button>
          <Typography variant="caption">
            صفحه {page.toLocaleString('fa-IR')} از {pager.totalPages.toLocaleString('fa-IR')}
          </Typography>
          <Button
            size="small"
            disabled={page >= pager.totalPages || loading}
            onClick={() => setPage((p) => p + 1)}
          >
            بعدی
          </Button>
        </Stack>
      )}

      <InvoiceDetailDialog invoice={detail} onClose={() => setDetail(null)} />
    </Stack>
  );
}
