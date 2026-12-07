'use client';
import {
  Alert,
  Box,
  Button,
  Chip,
  Container,
  Dialog,
  DialogContent,
  DialogTitle,
  FormControl,
  Grid,
  InputLabel,
  LinearProgress,
  MenuItem,
  Pagination,
  Paper,
  Select,
  Stack,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
  Checkbox,
} from '@mui/material';
import { VisibilityRounded } from '@mui/icons-material';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { PageJumper } from '@/components/search/pagination';
import useRequestCache from '@/hooks/use-request-cache';
import { toast } from 'sonner';
import type { ErrorLogItem, PaletteColorKey } from './error-logs-types';
import {
  numberFormatter,
  colorVar,
  colorAlpha,
  levelMeta,
  categoryLabels,
  fetcher,
  buildUrl,
} from './error-logs-helpers';
import { DetailDialog } from './index';
import { ErrorLogTimestampCell } from './error-log-timestamp-cell';
import { ErrorLogsOverview } from './error-logs-overview';
import { ErrorLogsHeader } from './ErrorLogsHeader';
import { ErrorLogTableRow } from './ErrorLogTableRow';

import type { useErrorLogsViewController } from './index.error-logs-view-controller';

type Model = ReturnType<typeof useErrorLogsViewController>;

export function renderErrorLogsView(model: Model) {
  const {
    page,
    setPage,
    q,
    setQ,
    level,
    setLevel,
    category,
    setCategory,
    resolved,
    setResolved,
    source,
    setSource,
    userId,
    setUserId,
    requestId,
    setRequestId,
    fingerprint,
    setFingerprint,
    fromDate,
    setFromDate,
    toDate,
    setToDate,
    setDatePreset,
    datePreset,
    resetFilters,
    selected,
    setSelected,
    selectedIds,
    setSelectedIds,
    debouncedQ,
    setDebouncedQ,
    url,
    data,
    error,
    isLoading,
    isValidating,
    mutate,
    exportUrl,
    markResolved,
    cleanupResolved,
    shareFilters,
    savedPresets,
    saveCurrentPreset,
    loadPreset,
    deletePreset,
    markSelectedResolved,
    retryLog,
    liveTail,
    setLiveTail,
    grouped,
    setGrouped,
  } = model;
  return (
    <Container
      maxWidth="xl"
      dir="rtl"
      onKeyDown={(event) => {
        const target = event.target as HTMLElement;
        const isTyping =
          target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable;
        if (event.key === '/' && !isTyping) {
          event.preventDefault();
          event.currentTarget
            .querySelector<HTMLInputElement>('input[aria-label="جست‌وجوی لاگ‌ها"]')
            ?.focus();
        }
        if (event.key === 'Escape' && document.activeElement instanceof HTMLElement)
          document.activeElement.blur();
      }}
      sx={{
        py: { xs: 3, md: 4 },
        color: 'text.primary',
        '& .MuiTypography-root': { color: 'text.primary' },
        '& .MuiTypography-colorTextSecondary': { color: 'text.secondary' },
        '& .MuiTableCell-root': { color: 'text.primary', fontWeight: 650 },
        '& .MuiInputBase-root, & .MuiInputLabel-root': { color: 'text.primary' },
        '& .MuiOutlinedInput-notchedOutline': { borderColor: 'rgba(20, 28, 45, 0.32)' },
      }}
    >
      <Stack spacing={3}>
        <ErrorLogsHeader
          exportUrl={exportUrl}
          onRefresh={() => void mutate()}
          onShare={shareFilters}
          onCleanup={cleanupResolved}
        />

        {error ? (
          <Alert severity="error">
            {error instanceof Error ? error.message : 'خطا در دریافت لاگ‌ها'}
          </Alert>
        ) : null}
        {(isLoading || isValidating) && <LinearProgress />}

        <ErrorLogsOverview
          data={data}
          onSourceSelect={(value) => {
            setPage(1);
            setSource(value);
          }}
          onFingerprintSelect={(value) => {
            setPage(1);
            setFingerprint(value);
          }}
        />

        <Paper
          elevation={0}
          sx={{
            p: 2,
            borderRadius: 3,
            border: 1,
            borderColor: 'divider',
            position: 'sticky',
            top: 8,
            zIndex: 5,
            bgcolor: 'background.paper',
          }}
        >
          <Grid container spacing={1.25} alignItems="center">
            <Grid size={{ xs: 12, md: 4 }}>
              <TextField
                fullWidth
                label="جست‌وجو در پیام، منبع، مسیر"
                inputProps={{ 'aria-label': 'جست‌وجوی لاگ‌ها' }}
                value={q}
                onChange={(event) => {
                  setPage(1);
                  setQ(event.target.value);
                }}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 4, md: 2 }}>
              <FormControl fullWidth>
                <InputLabel>بازهٔ زمانی</InputLabel>
                <Select
                  label="بازهٔ زمانی"
                  value={datePreset}
                  onChange={(event) => {
                    setPage(1);
                    setDatePreset(event.target.value);
                  }}
                >
                  <MenuItem value="all">همهٔ زمان‌ها</MenuItem>
                  <MenuItem value="today">امروز</MenuItem>
                  <MenuItem value="yesterday">دیروز</MenuItem>
                  <MenuItem value="7d">۷ روز اخیر</MenuItem>
                  <MenuItem value="30d">۳۰ روز اخیر</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid size={{ xs: 12, sm: 4, md: 2 }}>
              <TextField
                fullWidth
                label="منبع"
                value={source}
                onChange={(event) => {
                  setPage(1);
                  setSource(event.target.value);
                }}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 4, md: 2 }}>
              <TextField
                fullWidth
                label="شناسهٔ درخواست"
                value={requestId}
                onChange={(event) => {
                  setPage(1);
                  setRequestId(event.target.value);
                }}
                inputProps={{ dir: 'ltr' }}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 4, md: 2 }}>
              <TextField
                fullWidth
                label="شناسهٔ کاربر"
                value={userId}
                onChange={(event) => {
                  setPage(1);
                  setUserId(event.target.value);
                }}
                inputProps={{ dir: 'ltr' }}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 4, md: 2 }}>
              <FormControl fullWidth>
                <InputLabel>سطح</InputLabel>
                <Select
                  label="سطح"
                  value={level}
                  onChange={(event) => {
                    setPage(1);
                    setLevel(event.target.value);
                  }}
                >
                  <MenuItem value="">همه</MenuItem>
                  <MenuItem value="error">خطا</MenuItem>
                  <MenuItem value="warning">هشدار</MenuItem>
                  <MenuItem value="info">اطلاع</MenuItem>
                  <MenuItem value="success">موفق</MenuItem>
                  <MenuItem value="debug">تشخیصی</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid size={{ xs: 12, sm: 4, md: 2 }}>
              <FormControl fullWidth>
                <InputLabel>دسته</InputLabel>
                <Select
                  label="دسته"
                  value={category}
                  onChange={(event) => {
                    setPage(1);
                    setCategory(event.target.value);
                  }}
                >
                  <MenuItem value="">همه</MenuItem>
                  {Object.entries(categoryLabels).map(([value, label]) => (
                    <MenuItem key={value} value={value}>
                      {label}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>
            <Grid size={{ xs: 12, sm: 4, md: 2 }}>
              <FormControl fullWidth>
                <InputLabel>وضعیت</InputLabel>
                <Select
                  label="وضعیت"
                  value={resolved}
                  onChange={(event) => {
                    setPage(1);
                    setResolved(event.target.value);
                  }}
                >
                  <MenuItem value="">همه</MenuItem>
                  <MenuItem value="false">باز</MenuItem>
                  <MenuItem value="true">حل‌شده</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid size={{ xs: 12, sm: 4, md: 2 }}>
              <TextField
                fullWidth
                type="date"
                label="از تاریخ"
                value={fromDate}
                onChange={(event) => {
                  setPage(1);
                  setFromDate(event.target.value);
                }}
                InputLabelProps={{ shrink: true }}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 4, md: 2 }}>
              <TextField
                fullWidth
                type="date"
                label="تا تاریخ"
                value={toDate}
                onChange={(event) => {
                  setPage(1);
                  setToDate(event.target.value);
                }}
                InputLabelProps={{ shrink: true }}
              />
            </Grid>
            <Grid size={{ xs: 12, md: 2 }}>
              <Typography
                variant="body2"
                color="text.secondary"
                textAlign={{ xs: 'right', md: 'left' }}
              >
                {numberFormatter.format(data?.pagination.total ?? 0)} لاگ
              </Typography>
            </Grid>
            <Grid size={{ xs: 12, md: 2 }}>
              <Stack
                direction="row"
                alignItems="center"
                justifyContent="space-between"
                sx={{ px: 1 }}
              >
                <Typography variant="body2" fontWeight={800}>
                  گروه‌بندی تکراری‌ها
                </Typography>
                <Switch
                  checked={grouped}
                  onChange={(event) => {
                    setGrouped(event.target.checked);
                    setPage(1);
                  }}
                  inputProps={{ 'aria-label': 'گروه‌بندی لاگ‌های همسان' }}
                />
              </Stack>
            </Grid>
            <Grid size={{ xs: 12, md: 2 }}>
              <Button fullWidth variant="outlined" onClick={resetFilters}>
                پاک‌کردن فیلترها
              </Button>
            </Grid>
            <Grid size={{ xs: 12, md: 3 }}>
              <Stack direction="row" spacing={1}>
                <Button variant="contained" onClick={saveCurrentPreset}>
                  ذخیرهٔ فیلتر
                </Button>
                <FormControl fullWidth size="small">
                  <InputLabel>فیلترهای ذخیره‌شده</InputLabel>
                  <Select
                    label="فیلترهای ذخیره‌شده"
                    value=""
                    onChange={(event) => {
                      const preset = savedPresets.find((item) => item.name === event.target.value);
                      if (preset) loadPreset(preset.query);
                    }}
                  >
                    {savedPresets.map((preset) => (
                      <MenuItem key={preset.name} value={preset.name}>
                        <Stack direction="row" justifyContent="space-between" width="100%">
                          <span>{preset.name}</span>
                          <Button
                            size="small"
                            onClick={(event) => {
                              event.stopPropagation();
                              deletePreset(preset.name);
                            }}
                          >
                            حذف
                          </Button>
                        </Stack>
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Stack>
            </Grid>
            <Grid size={{ xs: 12, md: 2 }}>
              <Stack
                direction="row"
                alignItems="center"
                justifyContent="space-between"
                sx={{ px: 1 }}
              >
                <Typography variant="body2" fontWeight={800}>
                  نمای زنده
                </Typography>
                <Switch
                  checked={liveTail}
                  onChange={(event) => setLiveTail(event.target.checked)}
                  inputProps={{ 'aria-label': 'به‌روزرسانی زندهٔ لاگ‌ها' }}
                />
              </Stack>
            </Grid>
          </Grid>
        </Paper>

        {selectedIds.length > 0 ? (
          <Paper
            elevation={0}
            sx={{
              p: 1.25,
              borderRadius: 2,
              border: 1,
              borderColor: 'primary.main',
              bgcolor: 'action.hover',
            }}
          >
            <Stack direction="row" alignItems="center" spacing={1}>
              <Typography variant="body2" fontWeight={900}>
                {numberFormatter.format(selectedIds.length)} لاگ انتخاب شده
              </Typography>
              <Button size="small" variant="contained" onClick={() => void markSelectedResolved()}>
                حل‌کردن انتخاب‌شده‌ها
              </Button>
              <Button size="small" onClick={() => setSelectedIds([])}>
                لغو انتخاب
              </Button>
            </Stack>
          </Paper>
        ) : null}

        <TableContainer
          component={Paper}
          elevation={0}
          sx={{ borderRadius: 3, border: 1, borderColor: 'divider', overflowX: 'auto' }}
        >
          <Table>
            <TableHead sx={{ position: 'sticky', top: 0, zIndex: 2, bgcolor: 'background.paper' }}>
              <TableRow>
                <TableCell padding="checkbox">
                  <Checkbox
                    checked={
                      Boolean(data?.data.length) &&
                      data?.data.every((item) => selectedIds.includes(item.id))
                    }
                    indeterminate={
                      selectedIds.length > 0 &&
                      !data?.data.every((item) => selectedIds.includes(item.id))
                    }
                    onChange={(event) => {
                      const pageIds = data?.data.map((item) => item.id) ?? [];
                      setSelectedIds((current) =>
                        event.target.checked
                          ? Array.from(new Set([...current, ...pageIds]))
                          : current.filter((id) => !pageIds.includes(id)),
                      );
                    }}
                    inputProps={{ 'aria-label': 'انتخاب همهٔ لاگ‌های این صفحه' }}
                  />
                </TableCell>
                <TableCell component="th" scope="col">
                  سطح
                </TableCell>
                <TableCell component="th" scope="col">
                  پیام
                </TableCell>
                <TableCell component="th" scope="col">
                  منبع
                </TableCell>
                <TableCell component="th" scope="col">
                  عامل
                </TableCell>
                <TableCell component="th" scope="col">
                  دسته
                </TableCell>
                <TableCell component="th" scope="col">
                  زمان
                </TableCell>
                <TableCell component="th" scope="col">
                  وضعیت
                </TableCell>
                <TableCell component="th" scope="col" align="right">
                  عملیات
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {data?.data.map((item, rowIndex) => (
                <ErrorLogTableRow
                  key={item.id}
                  item={item}
                  rowIndex={rowIndex}
                  previousCreatedAt={data.data[rowIndex - 1]?.createdAt}
                  selected={selectedIds.includes(item.id)}
                  onToggleSelected={(checked) =>
                    setSelectedIds((current) =>
                      checked ? [...current, item.id] : current.filter((id) => id !== item.id),
                    )
                  }
                  onSelect={() => setSelected(item)}
                  onResolve={() => void markResolved(item)}
                />
              ))}
              {!isLoading && data?.data.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9}>
                    <Stack spacing={1} alignItems="center" sx={{ py: 4 }}>
                      <Typography variant="body2" color="text.secondary" textAlign="center">
                        {data.stats.total === 0
                          ? 'کالکشن لاگ خطا فعلاً خالی است و هنوز خطایی ثبت نشده.'
                          : 'لاگی برای فیلتر فعلی پیدا نشد.'}
                      </Typography>
                      {data.stats.total > 0 && resolved === 'false' ? (
                        <Button size="small" onClick={() => setResolved('')}>
                          نمایش همه وضعیت‌ها
                        </Button>
                      ) : null}
                    </Stack>
                  </TableCell>
                </TableRow>
              ) : null}
            </TableBody>
          </Table>
        </TableContainer>

        <Stack direction="row" alignItems="center" justifyContent="center" gap={2} flexWrap="wrap">
          <Pagination
            page={page}
            count={data?.pagination.totalPages ?? 1}
            onChange={(_, nextPage) => setPage(nextPage)}
          />
          <PageJumper pages={data?.pagination.totalPages ?? 1} onJump={setPage} />
        </Stack>
      </Stack>

      <DetailDialog item={selected} onClose={() => setSelected(null)} onRetry={retryLog} />
    </Container>
  );
}
