import { DgkInventoryResponse } from '@/services/digikala/inventory';
import { RefreshButton } from '@/components/refresh';
import {
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  LinearProgress,
  Pagination,
  Paper,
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
  Tooltip,
  Typography,
} from '@mui/material';
import DialogCloseButton from './dialog-close-button';
import ListFilterBar from '@/components/admin/list-filter-bar';
import { PageJumper } from '@/components/search/pagination';
import ZoomableImage from '@/components/zoomable-image';
import EditRoundedIcon from '@mui/icons-material/EditRounded';
import CheckRoundedIcon from '@mui/icons-material/CheckRounded';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import Link from 'next/link';
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import StockCell from './StockCell';
import StockDiffBadge from './StockDiffBadge';

import type { useInventoryController } from './inventory.inventory-controller';

type Model = ReturnType<typeof useInventoryController>;

export function renderInventory(model: Model) {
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
    abortRef,
    page,
    setPage,
    lastUpdated,
    setLastUpdated,
    autoRefresh,
    setAutoRefresh,
    facets,
    setFacets,
    selected,
    setSelected,
    bulkDialog,
    setBulkDialog,
    bulkVal,
    setBulkVal,
    bulkBusy,
    setBulkBusy,
    bulkDone,
    setBulkDone,
    exportBusy,
    exportInventory,
    handleLoadInventory,
    handleStockUpdated,
    filteredItems,
    selectableIds,
    selectedCount,
    allSelected,
    someSelected,
    toggleOne,
    toggleAll,
    patchStock,
    applyBulk,
    totalRows,
    totalPages,
    pageSize,
    isInitialLoading,
    mismatchCount,
  } = model;
  return (
    <Container maxWidth={false} sx={{ my: { xs: 1.5, md: 2 }, px: { xs: 1, md: 1.5 } }}>
      {loading && <LinearProgress />}

      <Paper
        elevation={0}
        sx={{ p: { xs: 1.5, md: 2 }, mb: 2, border: 1, borderColor: 'divider', borderRadius: 2 }}
      >
        <Stack
          direction={{ xs: 'column', md: 'row' }}
          alignItems={{ xs: 'stretch', md: 'center' }}
          justifyContent="space-between"
          gap={1.5}
        >
          <Stack>
            <Stack direction="row" gap={1} alignItems="center">
              <Typography variant="h6" fontWeight={800}>
                موجودی‌های دیجی‌کالا
              </Typography>
              {mismatchCount > 0 && (
                <Chip size="small" label={`${mismatchCount} اختلاف`} color="warning" />
              )}
            </Stack>
            <Typography variant="caption" color="text.secondary">
              {totalRows.toLocaleString('fa-IR')} ردیف · صفحه {page.toLocaleString('fa-IR')} از{' '}
              {totalPages.toLocaleString('fa-IR')}
            </Typography>
          </Stack>
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            gap={1}
            alignItems={{ xs: 'stretch', sm: 'center' }}
          >
            <FormControlLabel
              sx={{ m: 0 }}
              control={
                <Switch
                  size="small"
                  checked={autoRefresh}
                  onChange={(e) => setAutoRefresh(e.target.checked)}
                />
              }
              label={<Typography variant="caption">به‌روزرسانی خودکار</Typography>}
            />
            <Button size="small" variant="outlined" disabled={exportBusy} onClick={exportInventory}>
              {exportBusy ? <CircularProgress size={14} /> : 'خروجی اکسل (ایمیل)'}
            </Button>
            <RefreshButton disabled={loading} onClick={() => handleLoadInventory()} />
          </Stack>
        </Stack>
        {lastUpdated && (
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
            آخرین به‌روزرسانی:{' '}
            {new Intl.DateTimeFormat('fa-IR', {
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
            }).format(new Date(lastUpdated))}
            {autoRefresh && ' · هر ۳۰ ثانیه'}
          </Typography>
        )}
      </Paper>

      <ListFilterBar
        search={query}
        onSearchChange={setQuery}
        searchPlaceholder="فیلتر: عنوان، بارکد، کد کالا..."
        resultCount={filteredItems.length}
        onClear={() => {
          setQuery('');
          setFacets({ diff: [], match: [], stock: [] });
        }}
        onFacetChange={(key, values) => setFacets((p) => ({ ...p, [key]: values }))}
        facets={[
          {
            key: 'diff',
            label: 'تطبیق انبار',
            value: facets.diff,
            options: [
              { value: 'mismatch', label: 'مغایر با انبار' },
              { value: 'equal', label: 'برابر' },
            ],
          },
          {
            key: 'match',
            label: 'اتصال سایت',
            value: facets.match,
            options: [
              { value: 'matched', label: 'متصل به سایت' },
              { value: 'unmatched', label: 'بدون اتصال' },
            ],
          },
          {
            key: 'stock',
            label: 'موجودی',
            value: facets.stock,
            options: [
              { value: 'instock', label: 'موجود' },
              { value: 'outofstock', label: 'ناموجود' },
            ],
          },
        ]}
      />

      {selectedCount > 0 && (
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
            {selectedCount.toLocaleString('fa-IR')} ردیف انتخاب شده
          </Typography>
          <Stack direction="row" gap={1} flexWrap="wrap">
            <Tooltip title="موجودی دیجی‌کالا را برابر موجودی انبار سایت قرار می‌دهد">
              <span>
                <Button
                  size="small"
                  variant="contained"
                  disabled={bulkBusy}
                  onClick={() => applyBulk('sync')}
                >
                  {bulkBusy ? <CircularProgress size={16} /> : 'همگام‌سازی با انبار'}
                </Button>
              </span>
            </Tooltip>
            <Button
              size="small"
              variant="outlined"
              disabled={bulkBusy}
              onClick={() => {
                setBulkVal('');
                setBulkDialog(true);
              }}
            >
              تنظیم موجودی یکسان
            </Button>
            <Button
              size="small"
              color="inherit"
              disabled={bulkBusy}
              onClick={() => setSelected(new Set())}
            >
              لغو انتخاب
            </Button>
          </Stack>
        </Stack>
      )}

      {error && (
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          alignItems={{ xs: 'stretch', sm: 'center' }}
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
          <Button
            variant="outlined"
            color="error"
            disabled={loading}
            onClick={() => handleLoadInventory()}
          >
            تلاش دوباره
          </Button>
        </Stack>
      )}

      {isInitialLoading && (
        <Stack spacing={1} sx={{ mb: 2 }}>
          {Array.from({ length: 8 }).map((_, i) => (
            <Paper
              key={i}
              elevation={0}
              sx={{ p: 1.25, border: 1, borderColor: 'divider', borderRadius: 2 }}
            >
              <Stack direction="row" gap={1.5} alignItems="center">
                <Skeleton variant="rounded" width={48} height={48} />
                <Stack flex={1} spacing={0.75}>
                  <Skeleton variant="text" width="56%" />
                  <Skeleton variant="text" width="34%" />
                </Stack>
                <Skeleton variant="rounded" width={120} height={32} />
              </Stack>
            </Paper>
          ))}
        </Stack>
      )}

      <TableContainer
        sx={{
          border: 1,
          borderColor: 'divider',
          borderRadius: 2,
          display: isInitialLoading ? 'none' : 'block',
        }}
      >
        <Table>
          <TableHead>
            <TableRow>
              <TableCell padding="checkbox">
                <Checkbox
                  size="small"
                  checked={allSelected}
                  indeterminate={someSelected}
                  disabled={selectableIds.length === 0}
                  onChange={(e) => toggleAll(e.target.checked)}
                  inputProps={{ 'aria-label': 'انتخاب همه' }}
                />
              </TableCell>
              <TableCell width={44}>#</TableCell>
              <TableCell width="42%">کالا</TableCell>
              <TableCell width="24%">موجودی</TableCell>
              <TableCell width="14%" align="center">
                انبار
              </TableCell>
              <TableCell width="16%">کد محصول</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {filteredItems.map((item, i) => (
              <TableRow
                key={item.product_variant_id}
                selected={selected.has(item.product_variant_id)}
              >
                <TableCell padding="checkbox">
                  <Checkbox
                    size="small"
                    checked={selected.has(item.product_variant_id)}
                    onChange={(e) => toggleOne(item.product_variant_id, e.target.checked)}
                    inputProps={{ 'aria-label': `انتخاب ${item.title}` }}
                  />
                </TableCell>
                <TableCell>{i + 1 + (page - 1) * pageSize}</TableCell>
                <TableCell>
                  <Stack direction="row" alignItems="center" gap={1}>
                    <ZoomableImage
                      src={item.match?.mediaId ? `/api/media/${item.match.mediaId}` : item.img_src}
                      width={40}
                      height={40}
                      alt={item.title}
                    />
                    <Stack>
                      <Typography
                        variant="body2"
                        component={Link}
                        target="_blank"
                        href={item.product_url}
                        sx={{
                          color: 'inherit',
                          textDecoration: 'none',
                          '&:hover': { textDecoration: 'underline' },
                        }}
                      >
                        {item.title}
                      </Typography>
                      {item.match && (
                        <Typography
                          variant="caption"
                          color="text.secondary"
                          component={Link}
                          target="_blank"
                          href={`/product/${item.match.slug}`}
                        >
                          {item.match.displayName}
                        </Typography>
                      )}
                    </Stack>
                  </Stack>
                </TableCell>
                <TableCell>
                  <StockCell item={item} vendorId={vendorId} onUpdated={handleStockUpdated} />
                </TableCell>
                <TableCell align="center">
                  <StockDiffBadge
                    warehouse={item.match?.quantity ?? item.warehouse_stock}
                    dgk={Number(item.marketplace_seller_stock ?? 0)}
                  />
                </TableCell>
                <TableCell>{item.supplier_code || 'N/A'}</TableCell>
              </TableRow>
            ))}
            {!loading && response && response.items.length === 0 && (
              <TableRow>
                <TableCell colSpan={6}>
                  <Typography
                    variant="body2"
                    color="text.secondary"
                    textAlign="center"
                    sx={{ py: 3 }}
                  >
                    موجودی‌ای برای نمایش دریافت نشد.
                  </Typography>
                </TableCell>
              </TableRow>
            )}
            {!loading && response && response.items.length > 0 && filteredItems.length === 0 && (
              <TableRow>
                <TableCell colSpan={6}>
                  <Typography
                    variant="body2"
                    color="text.secondary"
                    textAlign="center"
                    sx={{ py: 3 }}
                  >
                    برای فیلتر «{query}» نتیجه‌ای پیدا نشد.
                  </Typography>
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
          روی آیکون ✏️ هر ردیف کلیک کنید تا موجودی را مستقیماً ویرایش کنید.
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

      {/* Set the same stock value on every selected row. */}
      <Dialog
        open={bulkDialog}
        onClose={() => !bulkBusy && setBulkDialog(false)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle sx={{ position: 'relative', pr: 6 }}>
          موجودی گروهی
          <DialogCloseButton onClose={() => setBulkDialog(false)} disabled={bulkBusy} />
        </DialogTitle>
        <DialogContent>
          <Typography variant="caption" color="text.secondary" display="block" mb={1.5}>
            روی {selectedCount.toLocaleString('fa-IR')} ردیف انتخاب‌شده اعمال می‌شود.
          </Typography>
          <Stack spacing={2}>
            <TextField
              fullWidth
              size="small"
              type="number"
              label="موجودی جدید برای همه"
              value={bulkVal}
              onChange={(e) => setBulkVal(e.target.value)}
              slotProps={{ input: { inputProps: { min: 0, step: 1 } } }}
              autoFocus
              disabled={bulkBusy}
            />
            {bulkBusy && (
              <Stack spacing={0.5}>
                <LinearProgress
                  variant="determinate"
                  value={(bulkDone / Math.max(1, selectedCount)) * 100}
                />
                <Typography variant="caption" color="text.secondary">
                  {bulkDone.toLocaleString('fa-IR')} از {selectedCount.toLocaleString('fa-IR')}
                </Typography>
              </Stack>
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setBulkDialog(false)} disabled={bulkBusy}>
            لغو
          </Button>
          <Button variant="contained" onClick={() => applyBulk('same')} disabled={bulkBusy}>
            {bulkBusy ? <CircularProgress size={16} /> : 'اعمال روی همه'}
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
}
