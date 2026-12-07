'use client';
import { useCallback, useEffect, useState } from 'react';
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  Divider,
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
import { SyncRounded } from '@mui/icons-material';
import { toast } from 'sonner';
import type { ReconcileRow, ReconcileSummary } from '../types';
import { api, CHUNK_SIZE } from '../utils';

import type { useReconcileTabController } from './ReconcileTab.reconcile-tab-controller';

type Model = ReturnType<typeof useReconcileTabController>;

export function renderReconcileTab(model: Model) {
  const {
    rows,
    setRows,
    summary,
    setSummary,
    loading,
    setLoading,
    progress,
    setProgress,
    reasons,
    setReasons,
    statusFilter,
    setStatusFilter,
    runReconcile,
    runChunked,
    runApply,
    missing,
    mismatch,
    titleMismatches,
    filtered,
    CAP,
    shown,
    pct,
  } = model;
  return (
    <Stack spacing={2}>
      <Typography variant="body2" color="text.secondary">
        مقایسه‌ی کالاهای سایت با هلو برای بازیابی بعد از خطای ۵۰۴. عملیات اصلاح به‌صورت تکه‌تکه و با
        نوار پیشرفت اجرا می‌شود تا دوباره تایم‌اوت نشود.
      </Typography>

      <Stack direction="row" spacing={1.5} flexWrap="wrap" alignItems="center">
        <Button
          variant="outlined"
          onClick={runReconcile}
          disabled={loading || Boolean(progress)}
          startIcon={loading ? <CircularProgress size={14} color="inherit" /> : <SyncRounded />}
        >
          بررسی مجدد
        </Button>
        <Button
          variant="contained"
          color="secondary"
          disabled={!missing.length || Boolean(progress)}
          onClick={() => runChunked(missing, 'ارسال کالاهای ناموجود')}
        >
          ارسال کالاهای ناموجود ({missing.length.toLocaleString('fa-IR')})
        </Button>
        <Button
          variant="contained"
          disabled={!mismatch.length || Boolean(progress)}
          onClick={() => runChunked(mismatch, 'به‌روزرسانی ناهماهنگ‌ها')}
        >
          به‌روزرسانی ناهماهنگ‌ها ({mismatch.length.toLocaleString('fa-IR')})
        </Button>
        <Button
          variant="text"
          disabled={!rows.length || Boolean(progress)}
          onClick={() =>
            runChunked(
              rows.filter((r) => r.status !== 'missing'),
              'به‌روزرسانی قیمت همه',
            )
          }
        >
          به‌روزرسانی قیمت همه
        </Button>
        <Button
          variant="outlined"
          color="warning"
          disabled={!titleMismatches.length || Boolean(progress)}
          onClick={() => runApply(titleMismatches, 'fixTitles', 'اصلاح عنوان‌های هلو')}
        >
          اصلاح عنوان‌ها ({titleMismatches.length.toLocaleString('fa-IR')})
        </Button>
      </Stack>

      {progress && (
        <Box>
          <Stack direction="row" justifyContent="space-between" mb={0.5}>
            <Typography variant="caption">{progress.label}</Typography>
            <Typography variant="caption">
              {progress.done.toLocaleString('fa-IR')} / {progress.total.toLocaleString('fa-IR')} (
              {pct.toLocaleString('fa-IR')}٪)
            </Typography>
          </Stack>
          <LinearProgress variant="determinate" value={pct} />
        </Box>
      )}

      {summary && (
        <Stack direction="row" spacing={1} flexWrap="wrap">
          <Chip size="small" label={`واریانت سایت: ${summary.total.toLocaleString('fa-IR')}`} />
          <Chip
            size="small"
            color="error"
            variant="outlined"
            label={`ناموجود: ${summary.missing.toLocaleString('fa-IR')}`}
          />
          <Chip
            size="small"
            color="warning"
            variant="outlined"
            label={`ناهماهنگ: ${summary.mismatch.toLocaleString('fa-IR')}`}
          />
          <Chip
            size="small"
            color="success"
            variant="outlined"
            label={`سالم: ${summary.ok.toLocaleString('fa-IR')}`}
          />
          <Chip size="small" label={`در هلو: ${summary.holooTotal.toLocaleString('fa-IR')}`} />
        </Stack>
      )}

      {reasons && (
        <Box
          sx={{
            p: 1.5,
            bgcolor: 'warning.50',
            border: '1px solid',
            borderColor: 'warning.200',
            borderRadius: 1,
          }}
        >
          <Typography variant="caption" fontWeight={700} display="block" mb={0.5}>
            علت خطاها:
          </Typography>
          <Stack spacing={0.25}>
            {Object.entries(reasons.counts).map(([k, v]) => (
              <Typography key={k} variant="caption" color="text.secondary">
                {k}: {v.toLocaleString('fa-IR')}
                {reasons.samples[k] ? ` — ${reasons.samples[k]}` : ''}
              </Typography>
            ))}
          </Stack>
        </Box>
      )}

      <Divider />

      {summary && (
        <Stack direction="row" spacing={1} flexWrap="wrap">
          {(['problem', 'missing', 'mismatch', 'ok', 'all'] as const).map((f) => (
            <Chip
              key={f}
              size="small"
              color={statusFilter === f ? 'primary' : 'default'}
              variant={statusFilter === f ? 'filled' : 'outlined'}
              onClick={() => setStatusFilter(f)}
              label={
                f === 'problem'
                  ? 'مشکل‌دارها'
                  : f === 'missing'
                    ? 'ناموجود'
                    : f === 'mismatch'
                      ? 'ناهماهنگ'
                      : f === 'ok'
                        ? 'سالم'
                        : 'همه'
              }
            />
          ))}
        </Stack>
      )}

      {loading ? (
        <Box textAlign="center" py={4}>
          <CircularProgress size={28} />
        </Box>
      ) : !shown.length ? (
        <Typography color="text.secondary" textAlign="center" py={4}>
          {summary ? 'موردی در این فیلتر نیست.' : 'برای شروع، «بررسی مجدد» را بزنید.'}
        </Typography>
      ) : (
        <TableContainer sx={{ maxHeight: 480 }}>
          <Table size="small" stickyHeader>
            <TableHead>
              <TableRow sx={{ '& th': { fontWeight: 700 } }}>
                <TableCell>وضعیت</TableCell>
                <TableCell>بارکد</TableCell>
                <TableCell>نام</TableCell>
                <TableCell>موجودی</TableCell>
                <TableCell>تفاوت‌ها</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {shown.map((r) => (
                <TableRow key={r.ref} hover>
                  <TableCell>
                    <Chip
                      size="small"
                      color={
                        r.status === 'missing'
                          ? 'error'
                          : r.status === 'mismatch'
                            ? 'warning'
                            : 'success'
                      }
                      variant="outlined"
                      label={
                        r.status === 'missing'
                          ? 'ناموجود'
                          : r.status === 'mismatch'
                            ? 'ناهماهنگ'
                            : 'سالم'
                      }
                    />
                  </TableCell>
                  <TableCell sx={{ fontFamily: 'monospace' }}>{r.barcode}</TableCell>
                  <TableCell>
                    <Stack spacing={0.25}>
                      <Typography variant="body2">{r.name}</Typography>
                      {r.holooName && r.holooName !== r.name && (
                        <Typography variant="caption" color="text.secondary">
                          هلو: {r.holooName}
                        </Typography>
                      )}
                    </Stack>
                  </TableCell>
                  <TableCell>
                    <Typography variant="caption" color="text.secondary">
                      سایت: {r.siteFew.toLocaleString('fa-IR')}
                      {r.holooFew !== null
                        ? ` / هلو: ${r.holooFew.toLocaleString('fa-IR')}`
                        : ' / هلو: نامشخص'}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Typography variant="caption" color="text.secondary">
                      {r.diffs.join(' • ')}
                    </Typography>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
      {filtered.length > shown.length && (
        <Typography variant="caption" color="text.secondary">
          {shown.length.toLocaleString('fa-IR')} از {filtered.length.toLocaleString('fa-IR')} ردیف
          نمایش داده شد.
        </Typography>
      )}
    </Stack>
  );
}
