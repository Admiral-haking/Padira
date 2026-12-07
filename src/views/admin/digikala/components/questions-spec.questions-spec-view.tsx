'use client';
import { RefreshButton } from '@/components/refresh';
import { PageJumper } from '@/components/search/pagination';
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  Collapse,
  Container,
  Divider,
  IconButton,
  InputAdornment,
  LinearProgress,
  Pagination,
  Skeleton,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import QuestionAnswerRoundedIcon from '@mui/icons-material/QuestionAnswerRounded';
import SendRoundedIcon from '@mui/icons-material/SendRounded';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import PendingRoundedIcon from '@mui/icons-material/PendingRounded';
import ErrorRoundedIcon from '@mui/icons-material/ErrorRounded';
import ExpandMoreRoundedIcon from '@mui/icons-material/ExpandMoreRounded';
import OpenInNewRoundedIcon from '@mui/icons-material/OpenInNewRounded';
import ReplayRoundedIcon from '@mui/icons-material/ReplayRounded';
import Link from 'next/link';
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import type { QuestionItem, QuestionsData } from './questions-spec-types';
import { formatDate, getAnswerState, ANSWER_STATUS } from './questions-spec-helpers';
import { QuestionCard, FilterKey, FILTER_OPTIONS } from './questions-spec';

import type { useQuestionsSpecController } from './questions-spec.questions-spec-controller';

type Model = ReturnType<typeof useQuestionsSpecController>;

export function renderQuestionsSpec(model: Model) {
  const {
    vendorId,
    loading,
    setLoading,
    response,
    setResponse,
    error,
    setError,
    query,
    setQuery,
    deferredQuery,
    page,
    setPage,
    filter,
    setFilter,
    localAnswered,
    setLocalAnswered,
    bulkBusy,
    setBulkBusy,
    bulkDone,
    setBulkDone,
    abortRef,
    template,
    setTemplate,
    load,
    items,
    counts,
    totalPages,
    totalRows,
    isInitialLoading,
    handleFilterChange,
    answerable,
    handleBulkAnswer,
  } = model;
  return (
    <Container maxWidth={false} sx={{ my: 4, px: { xs: 1, md: 3 } }}>
      {loading && <LinearProgress />}

      {/* Header */}
      <Stack
        direction={{ xs: 'column', md: 'row' }}
        alignItems={{ xs: 'stretch', md: 'center' }}
        justifyContent="space-between"
        gap={1.5}
        sx={{ mb: 1.5 }}
      >
        <Stack>
          <Typography variant="h6" fontWeight={800}>
            سوالات مشتریان دیجی‌کالا
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {totalRows.toLocaleString('fa-IR')} سوال — صفحه {page.toLocaleString('fa-IR')} از{' '}
            {totalPages.toLocaleString('fa-IR')}
            {counts.unanswered > 0 && (
              <Box component="span" sx={{ mr: 1, color: 'warning.main', fontWeight: 700 }}>
                · {counts.unanswered.toLocaleString('fa-IR')} بی‌پاسخ در این صفحه
              </Box>
            )}
            {counts.rejected > 0 && (
              <Box component="span" sx={{ mr: 0.5, color: 'error.main', fontWeight: 700 }}>
                · {counts.rejected.toLocaleString('fa-IR')} رد شده
              </Box>
            )}
          </Typography>
        </Stack>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          gap={1}
          alignItems={{ xs: 'stretch', sm: 'center' }}
        >
          <TextField
            size="small"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="جست‌وجو: متن سوال، نام کاربر، نام کالا..."
            slotProps={{
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchRoundedIcon fontSize="small" />
                  </InputAdornment>
                ),
              },
            }}
            sx={{ minWidth: { xs: '100%', sm: 280 } }}
          />
          <RefreshButton disabled={loading} onClick={load} />
        </Stack>
      </Stack>

      {/* Filter chips */}
      <Stack direction="row" gap={0.75} flexWrap="wrap" sx={{ mb: 2 }}>
        {FILTER_OPTIONS.map((f) => (
          <Chip
            key={f.key}
            label={`${f.label}${counts[f.key] > 0 ? ` (${counts[f.key]})` : ''}`}
            color={filter === f.key ? f.color : 'default'}
            variant={filter === f.key ? 'filled' : 'outlined'}
            onClick={() => handleFilterChange(f.key)}
            clickable
            size="small"
          />
        ))}
      </Stack>

      {/* Bulk answer bar — answer all unanswered/rejected questions in view. */}
      {answerable.length > 0 && (
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          alignItems={{ xs: 'stretch', sm: 'center' }}
          justifyContent="space-between"
          gap={1}
          sx={{
            mb: 2,
            p: 1.25,
            borderRadius: 2,
            bgcolor: 'action.selected',
            border: 1,
            borderColor: 'divider',
          }}
        >
          <Typography variant="body2" fontWeight={700}>
            {answerable.length.toLocaleString('fa-IR')} سوال بی‌پاسخ در این نما
            {bulkBusy &&
              ` — ${bulkDone.toLocaleString('fa-IR')} از ${answerable.length.toLocaleString('fa-IR')}`}
          </Typography>
          <Tooltip
            title={
              template.trim()
                ? 'ارسال متن آمادهٔ پاسخ به همهٔ سوالات بی‌پاسخ این نما'
                : 'ابتدا متن آماده را در تنظیمات ثبت کنید'
            }
          >
            <span>
              <Button
                size="small"
                variant="contained"
                disabled={bulkBusy || !template.trim()}
                onClick={handleBulkAnswer}
                startIcon={
                  bulkBusy ? <CircularProgress size={14} color="inherit" /> : <SendRoundedIcon />
                }
              >
                پاسخ گروهی با متن آماده
              </Button>
            </span>
          </Tooltip>
        </Stack>
      )}

      {/* Error */}
      {error && (
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          alignItems="center"
          justifyContent="space-between"
          gap={1}
          sx={{
            mb: 2,
            p: 2,
            border: 1,
            borderColor: 'error.light',
            borderRadius: 2,
            bgcolor: 'rgba(var(--mui-palette-error-mainChannel) / 0.08)',
          }}
        >
          <Typography variant="body2" color="error.main">
            {error}
          </Typography>
          <Button variant="outlined" color="error" disabled={loading} onClick={load}>
            تلاش دوباره
          </Button>
        </Stack>
      )}

      {/* List */}
      {isInitialLoading ? (
        <Stack spacing={1.5}>
          {Array.from({ length: 6 }).map((_, i) => (
            <Box key={i} sx={{ p: 1.5, border: 1, borderColor: 'divider', borderRadius: 2 }}>
              <Stack direction="row" gap={1.5}>
                <Skeleton variant="rounded" width={44} height={44} />
                <Stack flex={1} spacing={0.5}>
                  <Skeleton variant="text" width="30%" />
                  <Skeleton variant="text" width="75%" />
                  <Skeleton variant="text" width="50%" />
                </Stack>
              </Stack>
            </Box>
          ))}
        </Stack>
      ) : (
        <Stack spacing={1.5}>
          {items.map((q) => (
            <QuestionCard
              key={q.id}
              question={q}
              vendorId={vendorId}
              template={template}
              onAnswered={(id) => setLocalAnswered((prev) => new Set([...prev, id]))}
            />
          ))}
          {!items.length && !loading && (
            <Stack alignItems="center" spacing={1.5} sx={{ py: 8 }}>
              <CheckCircleRoundedIcon sx={{ fontSize: 48, color: 'success.light' }} />
              <Typography variant="subtitle1" fontWeight={600}>
                {filter === 'unanswered'
                  ? 'همه سوالات پاسخ داده شده‌اند'
                  : 'سوالی در این دسته‌بندی یافت نشد'}
              </Typography>
              {filter !== 'all' && (
                <Button size="small" onClick={() => handleFilterChange('all')}>
                  مشاهده همه
                </Button>
              )}
            </Stack>
          )}
        </Stack>
      )}

      {/* Pagination */}
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        alignItems="center"
        justifyContent="space-between"
        gap={1.5}
        sx={{ mt: 3 }}
      >
        <Typography variant="caption" color="text.secondary">
          هر صفحه ۵۰ سوال — متن آماده پاسخ را از تنظیمات دیجی‌کالا تغییر دهید
        </Typography>
        <Pagination
          page={page}
          count={totalPages}
          siblingCount={1}
          boundaryCount={1}
          onChange={(_, n) => {
            setPage(n);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />
        <PageJumper
          pages={totalPages}
          onJump={(p) => {
            setPage(p);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />
      </Stack>
    </Container>
  );
}
