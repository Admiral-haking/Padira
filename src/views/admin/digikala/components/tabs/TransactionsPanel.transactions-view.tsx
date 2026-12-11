'use client';

import JalaliDateField from '@/components/jalali-date-field';
import { RefreshButton } from '@/components/refresh';
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  InputAdornment,
  LinearProgress,
  MenuItem,
  Skeleton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded';
import ChevronLeftRoundedIcon from '@mui/icons-material/ChevronLeftRounded';
import ChevronRightRoundedIcon from '@mui/icons-material/ChevronRightRounded';
import { toman, n } from '../insight-helpers';
import TransactionDetailsDialog from './TransactionDetailsDialog';

import type { useTransactionsController } from './TransactionsPanel.transactions-controller';

type Model = ReturnType<typeof useTransactionsController>;

function formatDate(value?: string) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('fa-IR', { dateStyle: 'short' }).format(date);
}

/** GET /finance/transactions — money movements with the documented filters. */
export function renderTransactionsPanel(model: Model) {
  const { filters, updateFilter, resetFilters, loading, error, items, totals } = model;
  const isInitialLoading = loading && !items.length;

  return (
    <Box sx={{ mt: 3 }}>
      {loading && <LinearProgress sx={{ mb: 1 }} />}

      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        alignItems={{ xs: 'stretch', sm: 'center' }}
        justifyContent="space-between"
        gap={1}
        sx={{ mb: 1.5 }}
      >
        <Stack>
          <Typography variant="subtitle2" fontWeight={700}>
            تراکنش‌های مالی
          </Typography>
          <Typography variant="caption" color="text.secondary">
            در این صفحه — بستانکار {toman(totals.credit)} ت · بدهکار {toman(totals.debit)} ت · خالص{' '}
            {toman(totals.net)} ت
          </Typography>
        </Stack>
        <Stack direction="row" gap={1}>
          <Button
            size="small"
            variant="outlined"
            startIcon={model.exporting ? <CircularProgress size={14} /> : <DownloadRoundedIcon />}
            disabled={model.exporting}
            onClick={model.requestExport}
          >
            خروجی اکسل
          </Button>
          <RefreshButton disabled={loading} onClick={model.load} />
        </Stack>
      </Stack>

      <Stack direction={{ xs: 'column', md: 'row' }} gap={1} flexWrap="wrap" sx={{ mb: 1.5 }}>
        <TextField
          size="small"
          select
          label="وضعیت"
          value={filters.status}
          onChange={(e) => updateFilter('status', e.target.value)}
          sx={{ minWidth: 140 }}
        >
          <MenuItem value="">همه</MenuItem>
          {model.statuses.map((status) => (
            <MenuItem key={status} value={status}>
              {status}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          size="small"
          select
          label="نوع"
          value={filters.aggregationType}
          onChange={(e) => updateFilter('aggregationType', e.target.value)}
          sx={{ minWidth: 160 }}
        >
          <MenuItem value="">همه</MenuItem>
          {model.aggregationTypes.map((type) => (
            <MenuItem key={type} value={type}>
              {type}
            </MenuItem>
          ))}
        </TextField>
        <JalaliDateField
          size="small"
          label="از تاریخ"
          value={filters.from}
          onChange={(value) => updateFilter('from', value)}
          className="min-w-[150px]"
        />
        <JalaliDateField
          size="small"
          label="تا تاریخ"
          value={filters.to}
          onChange={(value) => updateFilter('to', value)}
          className="min-w-[150px]"
        />
        <TextField
          size="small"
          label="جست‌وجو"
          value={filters.search}
          onChange={(e) => updateFilter('search', e.target.value)}
          placeholder="شناسه سفارش، سریال، کد تنوع…"
          slotProps={{
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <SearchRoundedIcon fontSize="small" />
                </InputAdornment>
              ),
            },
          }}
          sx={{ flex: 1, minWidth: 200 }}
        />
        <Button size="small" color="inherit" onClick={resetFilters}>
          پاک‌کردن فیلترها
        </Button>
      </Stack>

      {error && (
        <Stack
          direction="row"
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
          <Button variant="outlined" color="error" size="small" onClick={model.load}>
            تلاش دوباره
          </Button>
        </Stack>
      )}

      {isInitialLoading && (
        <Stack spacing={1} sx={{ mb: 2 }}>
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} height={48} sx={{ borderRadius: 1 }} />
          ))}
        </Stack>
      )}

      <TableContainer
        sx={{
          display: isInitialLoading ? 'none' : 'block',
          border: 1,
          borderColor: 'divider',
          borderRadius: 1,
          overflowX: 'auto',
        }}
      >
        <Table size="small" sx={{ minWidth: 900 }}>
          <TableHead>
            <TableRow>
              <TableCell>تاریخ</TableCell>
              <TableCell>نوع</TableCell>
              <TableCell>شناسه</TableCell>
              <TableCell>کالا</TableCell>
              <TableCell>وضعیت</TableCell>
              <TableCell align="left">مبلغ (تومان)</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {items.map((item, index) => (
              <TableRow
                key={`${item.id ?? index}`}
                hover
                onClick={() => item.id && model.setSelectedId(Number(item.id))}
                sx={{ cursor: item.id ? 'pointer' : 'default' }}
              >
                <TableCell>{formatDate(item.transaction_time)}</TableCell>
                <TableCell>{item.category_label ?? item.aggregation_type ?? '—'}</TableCell>
                <TableCell>
                  <Typography variant="caption" fontFamily="monospace">
                    {item.unique_identifier ?? '—'}
                  </Typography>
                  {item.unique_identifier_tag && (
                    <Typography variant="caption" color="text.secondary" display="block">
                      {item.unique_identifier_tag}
                    </Typography>
                  )}
                </TableCell>
                <TableCell>
                  <Typography variant="body2">{item.product_title ?? '—'}</Typography>
                  {item.serial && (
                    <Typography variant="caption" color="text.secondary">
                      سریال: {item.serial}
                    </Typography>
                  )}
                </TableCell>
                <TableCell>
                  <Stack direction="row" gap={0.5}>
                    {item.status && <Chip size="small" variant="outlined" label={item.status} />}
                    {item.is_correction && <Chip size="small" color="warning" label="اصلاحی" />}
                  </Stack>
                </TableCell>
                <TableCell align="left">
                  <Typography
                    variant="body2"
                    fontWeight={700}
                    color={
                      String(item.direction ?? '').toLowerCase() === 'credit'
                        ? 'error.main'
                        : 'success.main'
                    }
                  >
                    {toman(item.amount ?? 0)}
                  </Typography>
                  {item.discount_sum ? (
                    <Typography variant="caption" color="text.secondary">
                      تخفیف: {toman(item.discount_sum)}
                    </Typography>
                  ) : null}
                </TableCell>
              </TableRow>
            ))}
            {!isInitialLoading && !items.length && (
              <TableRow>
                <TableCell colSpan={6} align="center">
                  <Stack alignItems="center" spacing={1} sx={{ py: 4 }}>
                    <Typography variant="subtitle2">تراکنشی با این فیلترها یافت نشد</Typography>
                    <Button variant="outlined" size="small" onClick={resetFilters}>
                      پاک‌کردن فیلترها
                    </Button>
                  </Stack>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>

      <Stack direction="row" alignItems="center" justifyContent="center" gap={1} sx={{ mt: 2 }}>
        <Button
          size="small"
          variant="outlined"
          disabled={model.page <= 1 || loading}
          onClick={() => model.setPage(Math.max(1, model.page - 1))}
          startIcon={<ChevronRightRoundedIcon />}
        >
          صفحه قبل
        </Button>
        <Typography variant="caption" color="text.secondary">
          صفحه {model.page.toLocaleString('fa-IR')}
        </Typography>
        <Button
          size="small"
          variant="outlined"
          disabled={!model.hasMore || loading}
          onClick={() => model.setPage(model.page + 1)}
          endIcon={<ChevronLeftRoundedIcon />}
        >
          صفحه بعد
        </Button>
      </Stack>

      <TransactionDetailsDialog
        vendorId={model.vendorId}
        transactionId={model.selectedId}
        onClose={() => model.setSelectedId(null)}
      />
    </Box>
  );
}
