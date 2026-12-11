'use client';

import JalaliDateField from '@/components/jalali-date-field';
import { PageJumper } from '@/components/search/pagination';
import { RefreshButton } from '@/components/refresh';
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  FormControlLabel,
  InputAdornment,
  LinearProgress,
  MenuItem,
  Pagination,
  Skeleton,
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
} from '@mui/material';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded';
import MailOutlineRoundedIcon from '@mui/icons-material/MailOutlineRounded';
import { n } from './insight-helpers';
import {
  NATURE_LABELS,
  SORT_LABELS,
  type CommitmentItem,
  type CommitmentsFilters,
} from './commitments-types';

import type { useCommitmentsController } from './commitments.commitments-controller';

type Model = ReturnType<typeof useCommitmentsController>;

function CommitmentRow({
  item,
  index,
  page,
}: {
  item: CommitmentItem;
  index: number;
  page: number;
}) {
  const commitment = item.commitment ?? {};
  const stock = item.stock ?? {};
  return (
    <TableRow hover>
      <TableCell width={40}>{(page - 1) * 50 + index + 1}</TableCell>
      <TableCell width="28%">
        <Stack direction="row" gap={1} alignItems="flex-start">
          {item.product_image && (
            <Box
              component="img"
              src={item.product_image}
              alt=""
              width={40}
              height={40}
              sx={{ borderRadius: 0.5, flexShrink: 0 }}
            />
          )}
          <Stack spacing={0.2} minWidth={0}>
            <Typography variant="body2" fontWeight={600}>
              {item.titleFa ?? '—'}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              کد فروشنده: {item.supplierCode || '—'} · تنوع: {item.variantId ?? '—'}
            </Typography>
          </Stack>
        </Stack>
      </TableCell>
      <TableCell width="10%">
        <Typography variant="body2">{n(stock.stock ?? 0)}</Typography>
        <Typography variant="caption" color="text.secondary">
          انبار {n(stock.warehouse ?? 0)} · تأمین {n(stock.supply ?? 0)}
        </Typography>
      </TableCell>
      <TableCell width="10%">{n(item.orders ?? 0)}</TableCell>
      <TableCell width="14%">
        <Stack direction="row" gap={0.5} flexWrap="wrap">
          <Chip size="small" color="warning" label={`امروز ${n(commitment.today ?? 0)}`} />
          <Chip size="small" variant="outlined" label={`بعدی ${n(commitment.nextDays ?? 0)}`} />
        </Stack>
      </TableCell>
      <TableCell width="12%">
        <Stack direction="row" gap={0.5} flexWrap="wrap">
          <Chip size="small" variant="outlined" label={`کل ${n(commitment.all ?? 0)}`} />
          {Number(commitment.delayed ?? 0) > 0 && (
            <Chip size="small" color="error" label={`تأخیری ${n(commitment.delayed ?? 0)}`} />
          )}
          {Number(commitment.effective ?? 0) > 0 && (
            <Chip size="small" color="success" label={`مؤثر ${n(commitment.effective ?? 0)}`} />
          )}
        </Stack>
      </TableCell>
      <TableCell width="12%">
        <Chip
          size="small"
          variant="outlined"
          label={item.natureLabel ?? NATURE_LABELS[String(item.natureId ?? '')] ?? '—'}
        />
      </TableCell>
    </TableRow>
  );
}

export function renderCommitments(model: Model) {
  const { filters, updateFilter, resetFilters, items, totals, totalRows, totalPages, loading } =
    model;
  const isInitialLoading = loading && !items.length;

  return (
    <Box>
      {loading && <LinearProgress sx={{ mb: 1 }} />}

      <Stack
        direction={{ xs: 'column', md: 'row' }}
        alignItems={{ xs: 'stretch', md: 'center' }}
        justifyContent="space-between"
        gap={1}
        sx={{ mb: 1.5 }}
      >
        <Stack>
          <Typography variant="h6" fontWeight={800}>
            تعهدات دیجی‌کالا
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {totalRows.toLocaleString('fa-IR')} ردیف — مجموع تعهد {n(totals.commitments)} · امروز{' '}
            {n(totals.today)}
            {totals.delayed > 0 ? ` · تأخیری ${n(totals.delayed)}` : ''} · موجودی {n(totals.stock)}
          </Typography>
        </Stack>
        <Stack direction="row" gap={1} flexWrap="wrap">
          <Button
            size="small"
            variant="outlined"
            startIcon={model.exporting ? <CircularProgress size={14} /> : <DownloadRoundedIcon />}
            disabled={model.exporting}
            onClick={() => model.requestExport(false)}
          >
            خروجی اکسل
          </Button>
          <Button
            size="small"
            variant="outlined"
            startIcon={<MailOutlineRoundedIcon />}
            disabled={model.exporting}
            onClick={() => model.requestExport(true)}
          >
            گزارش تعهدات
          </Button>
          <RefreshButton disabled={loading} onClick={model.load} />
        </Stack>
      </Stack>

      <Stack
        direction={{ xs: 'column', md: 'row' }}
        gap={1}
        flexWrap="wrap"
        alignItems="center"
        sx={{ mb: 1.5 }}
      >
        <TextField
          size="small"
          label="جست‌وجو"
          value={filters.search}
          onChange={(e) => updateFilter('search', e.target.value)}
          placeholder="عنوان، شناسه تنوع، کد فروشنده…"
          slotProps={{
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <SearchRoundedIcon fontSize="small" />
                </InputAdornment>
              ),
            },
          }}
          sx={{ flex: 1, minWidth: 220 }}
        />
        <TextField
          size="small"
          select
          label="ماهیت ارسال"
          value={filters.natureIds}
          onChange={(e) => updateFilter('natureIds', e.target.value)}
          sx={{ minWidth: 150 }}
        >
          <MenuItem value="">همه</MenuItem>
          {Object.entries(NATURE_LABELS).map(([value, label]) => (
            <MenuItem key={value} value={value}>
              {label}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          size="small"
          select
          label="مرتب‌سازی"
          value={filters.sort}
          onChange={(e) => updateFilter('sort', e.target.value as CommitmentsFilters['sort'])}
          sx={{ minWidth: 160 }}
        >
          {Object.entries(SORT_LABELS).map(([value, label]) => (
            <MenuItem key={value} value={value}>
              {label}
            </MenuItem>
          ))}
        </TextField>
        <JalaliDateField
          size="small"
          label="تا تاریخ تعهد"
          value={filters.toDate}
          onChange={(value) => updateFilter('toDate', value)}
          className="min-w-[150px]"
        />
        <FormControlLabel
          control={
            <Switch
              size="small"
              checked={filters.effectiveOnly}
              onChange={(e) => updateFilter('effectiveOnly', e.target.checked)}
            />
          }
          label={<Typography variant="caption">فقط تعهدات مؤثر</Typography>}
        />
        <Button size="small" color="inherit" onClick={resetFilters}>
          پاک‌کردن فیلترها
        </Button>
      </Stack>

      {model.error && (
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
            {model.error}
          </Typography>
          <Button variant="outlined" color="error" size="small" onClick={model.load}>
            تلاش دوباره
          </Button>
        </Stack>
      )}

      {isInitialLoading && (
        <Stack spacing={1} sx={{ mb: 2 }}>
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} height={52} sx={{ borderRadius: 1 }} />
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
        <Table sx={{ minWidth: 900 }}>
          <TableHead>
            <TableRow>
              <TableCell width={40}>#</TableCell>
              <TableCell width="28%">کالا</TableCell>
              <TableCell width="10%">موجودی</TableCell>
              <TableCell width="10%">سفارش</TableCell>
              <TableCell width="14%">تعهد امروز</TableCell>
              <TableCell width="12%">تعهد کل</TableCell>
              <TableCell width="12%">ماهیت ارسال</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {items.map((item, index) => (
              <CommitmentRow
                key={`${item.variantId ?? index}-${index}`}
                item={item}
                index={index}
                page={model.page}
              />
            ))}
            {!isInitialLoading && !items.length && (
              <TableRow>
                <TableCell colSpan={7} align="center">
                  <Stack alignItems="center" spacing={1} sx={{ py: 4 }}>
                    <Typography variant="subtitle2">تعهدی با این فیلترها یافت نشد</Typography>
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

      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        alignItems="center"
        justifyContent="space-between"
        gap={1.5}
        sx={{ mt: 2 }}
      >
        <Typography variant="caption" color="text.secondary">
          تعهد = تعدادی که فروشنده متعهد به تأمین آن است؛ «مؤثر» تعهدات فعال و مرتبط با سفارش‌های
          امروز است.
        </Typography>
        <Pagination
          page={model.page}
          count={totalPages}
          siblingCount={1}
          boundaryCount={1}
          onChange={(_, value) => model.setPage(value)}
        />
        <PageJumper pages={totalPages} onJump={(value) => model.setPage(value)} />
      </Stack>
    </Box>
  );
}
