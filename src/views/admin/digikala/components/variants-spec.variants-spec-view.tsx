'use client';
import { RefreshButton } from '@/components/refresh';
import ListFilterBar from '@/components/admin/list-filter-bar';
import { PageJumper } from '@/components/search/pagination';
import ZoomableImage from '@/components/zoomable-image';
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
  Divider,
  IconButton,
  LinearProgress,
  Menu,
  MenuItem,
  Pagination,
  Skeleton,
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
import MoreVertRoundedIcon from '@mui/icons-material/MoreVertRounded';
import EditRoundedIcon from '@mui/icons-material/EditRounded';
import Link from 'next/link';
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import DialogCloseButton from './dialog-close-button';
import type { VariantItem, VariantsPager, VariantsData } from './variants-spec-types';
import { VariantActions, VariantRow } from './variants-spec';

import type { useVariantsSpecController } from './variants-spec.variants-spec-controller';

type Model = ReturnType<typeof useVariantsSpecController>;

export function renderVariantsSpec(model: Model) {
  const {
    vendorId,
    loading,
    setLoading,
    items,
    setItems,
    pager,
    setPager,
    error,
    setError,
    query,
    setQuery,
    deferredQuery,
    facets,
    setFacets,
    page,
    setPage,
    abortRef,
    selected,
    setSelected,
    bulkDialog,
    setBulkDialog,
    bulkVal,
    setBulkVal,
    bulkActivate,
    setBulkActivate,
    bulkBusy,
    setBulkBusy,
    bulkDone,
    setBulkDone,
    exportBusy,
    exportVariants,
    callProxy,
    load,
    patchItem,
    filtered,
    selectableIds,
    selectedCount,
    allSelected,
    someSelected,
    toggleOne,
    toggleAll,
    openBulk,
    applyBulk,
    totalPages,
    totalRows,
    isInitialLoading,
  } = model;
  return (
    <Container maxWidth={false} sx={{ my: 4, px: { xs: 1, md: 3 } }}>
      {loading && <LinearProgress />}

      <Stack sx={{ mb: 1 }}>
        <Typography variant="h6" fontWeight={800}>
          واریانت‌های دیجی‌کالا
        </Typography>
        <Typography variant="caption" color="text.secondary">
          {totalRows.toLocaleString('fa-IR')} واریانت — صفحه {page.toLocaleString('fa-IR')} از{' '}
          {totalPages.toLocaleString('fa-IR')}
        </Typography>
      </Stack>

      <ListFilterBar
        search={query}
        onSearchChange={(v) => {
          setQuery(v);
          setPage(1);
        }}
        searchPlaceholder="فیلتر: عنوان، بارکد، کد واریانت..."
        resultCount={totalRows}
        onClear={() => {
          setQuery('');
          setFacets({ status: [], stock: [], flags: [] });
          setPage(1);
        }}
        right={
          <Stack direction="row" gap={1} alignItems="center">
            <Button size="small" variant="outlined" disabled={exportBusy} onClick={exportVariants}>
              {exportBusy ? <CircularProgress size={14} /> : 'خروجی اکسل (ایمیل)'}
            </Button>
            <RefreshButton disabled={loading} onClick={load} />
          </Stack>
        }
        onFacetChange={(key, values) => {
          setFacets((p) => ({ ...p, [key]: values }));
          setPage(1);
        }}
        facets={[
          {
            key: 'status',
            label: 'وضعیت',
            value: facets.status,
            options: [
              { value: 'active', label: 'فعال' },
              { value: 'inactive', label: 'غیرفعال' },
              { value: 'archived', label: 'آرشیو' },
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
          {
            key: 'flags',
            label: 'نشان‌ها',
            value: facets.flags,
            options: [
              { value: 'promo', label: 'تخفیف‌دار' },
              { value: 'buybox', label: 'برندهٔ بای‌باکس' },
            ],
          },
        ]}
      />

      {/* Bulk action bar — appears once one or more variants are selected. */}
      {selectedCount > 0 && (
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          alignItems={{ xs: 'stretch', sm: 'center' }}
          justifyContent="space-between"
          gap={1}
          sx={{
            mb: 1.5,
            p: 1.25,
            borderRadius: 2,
            bgcolor: 'action.selected',
            border: 1,
            borderColor: 'divider',
          }}
        >
          <Typography variant="body2" fontWeight={700}>
            {selectedCount.toLocaleString('fa-IR')} واریانت انتخاب شده
          </Typography>
          <Stack direction="row" gap={1} flexWrap="wrap">
            <Button size="small" variant="contained" onClick={() => openBulk('price')}>
              ویرایش گروهی قیمت
            </Button>
            <Button
              size="small"
              variant="contained"
              color="secondary"
              onClick={() => openBulk('stock')}
            >
              ویرایش گروهی موجودی
            </Button>
            <Button
              size="small"
              variant="outlined"
              color="warning"
              onClick={() => openBulk('activation')}
            >
              فعال/غیرفعال گروهی
            </Button>
            <Button size="small" color="inherit" onClick={() => setSelected(new Set())}>
              لغو انتخاب
            </Button>
          </Stack>
        </Stack>
      )}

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
          <Button variant="outlined" color="error" size="small" disabled={loading} onClick={load}>
            تلاش دوباره
          </Button>
        </Stack>
      )}

      {isInitialLoading && (
        <Stack spacing={1} sx={{ mb: 2 }}>
          {Array.from({ length: 8 }).map((_, i) => (
            <Stack
              key={i}
              direction="row"
              gap={1.5}
              alignItems="center"
              sx={{ p: 1.25, border: 1, borderColor: 'divider', borderRadius: 1 }}
            >
              <Skeleton variant="rounded" width={52} height={52} />
              <Stack flex={1} spacing={0.5}>
                <Skeleton variant="text" width="55%" />
                <Skeleton variant="text" width="35%" />
              </Stack>
              <Skeleton variant="rounded" width={120} height={28} />
            </Stack>
          ))}
        </Stack>
      )}

      <TableContainer
        sx={{
          overflowX: 'auto',
          border: 1,
          borderColor: 'divider',
          borderRadius: 1,
          display: isInitialLoading ? 'none' : 'block',
        }}
      >
        <Table
          sx={{
            minWidth: 900,
            width: '100%',
            tableLayout: 'fixed',
            '& th, & td': {
              whiteSpace: 'normal',
              overflowWrap: 'anywhere',
              wordBreak: 'break-word',
              verticalAlign: 'middle',
            },
          }}
        >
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
              <TableCell width={40}>#</TableCell>
              <TableCell width="30%">واریانت</TableCell>
              <TableCell width="15%">قیمت (تومان)</TableCell>
              <TableCell width="18%">موجودی</TableCell>
              <TableCell width="20%">وضعیت</TableCell>
              <TableCell width="12%">مشخصات</TableCell>
              <TableCell width={60} align="center">
                عملیات
              </TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {filtered.map((v, i) => (
              <VariantRow
                key={v.product_variant_id}
                v={v}
                index={i + 1 + (page - 1) * 50}
                vendorId={vendorId}
                onUpdated={(patch) => patchItem(v.product_variant_id, patch)}
                selected={selected.has(v.product_variant_id)}
                onToggleSelect={(checked) => toggleOne(v.product_variant_id, checked)}
              />
            ))}
            {!isInitialLoading && !filtered.length && (
              <TableRow>
                <TableCell colSpan={8} align="center">
                  <Stack alignItems="center" spacing={1} sx={{ py: 4 }}>
                    <Typography variant="subtitle2">واریانتی یافت نشد</Typography>
                    <Button variant="outlined" size="small" disabled={loading} onClick={load}>
                      تلاش دوباره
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
          داده‌ها مستقیم از API دیجی‌کالا — تغییرات در همین صفحه اعمال می‌شوند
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

      {/* Bulk edit dialog — applies one value to every selected variant. */}
      <Dialog
        open={bulkDialog !== null}
        onClose={() => !bulkBusy && setBulkDialog(null)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle sx={{ position: 'relative', pr: 6 }}>
          {bulkDialog === 'stock'
            ? 'موجودی گروهی'
            : bulkDialog === 'activation'
              ? 'فعال/غیرفعال گروهی'
              : 'قیمت گروهی'}
          <DialogCloseButton onClose={() => setBulkDialog(null)} disabled={bulkBusy} />
        </DialogTitle>
        <DialogContent>
          <Typography variant="caption" color="text.secondary" display="block" mb={1.5}>
            روی {selectedCount.toLocaleString('fa-IR')} واریانت انتخاب‌شده اعمال می‌شود.
          </Typography>
          <Stack spacing={2}>
            {bulkDialog === 'stock' ? (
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
            ) : bulkDialog === 'activation' ? (
              <TextField
                fullWidth
                size="small"
                select
                label="وضعیت جدید"
                value={bulkActivate ? 'active' : 'inactive'}
                onChange={(e) => setBulkActivate(e.target.value === 'active')}
                disabled={bulkBusy}
              >
                <MenuItem value="active">فعال</MenuItem>
                <MenuItem value="inactive">غیرفعال</MenuItem>
              </TextField>
            ) : (
              <TextField
                fullWidth
                size="small"
                type="number"
                label="قیمت جدید برای همه (تومان)"
                value={bulkVal}
                onChange={(e) => setBulkVal(e.target.value)}
                slotProps={{ input: { inputProps: { min: 1, step: 1000 } } }}
                autoFocus
                disabled={bulkBusy}
              />
            )}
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
          <Button onClick={() => setBulkDialog(null)} disabled={bulkBusy}>
            لغو
          </Button>
          <Button variant="contained" onClick={applyBulk} disabled={bulkBusy}>
            {bulkBusy ? <CircularProgress size={16} /> : 'اعمال روی همه'}
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
}
