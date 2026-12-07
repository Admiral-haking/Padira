'use client';
import { RefreshButton } from '@/components/refresh';
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  InputAdornment,
  LinearProgress,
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
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import DeleteRoundedIcon from '@mui/icons-material/DeleteRounded';
import InventoryRoundedIcon from '@mui/icons-material/InventoryRounded';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import VisibilityRoundedIcon from '@mui/icons-material/VisibilityRounded';
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import DialogCloseButton from './dialog-close-button';
import { PageJumper } from '@/components/search/pagination';
import type {
  PackageItem,
  PackagesData,
  Warehouse,
  PackageDetailItem,
} from './packages-spec-types';
import { statusChip, formatDate } from './packages-spec-helpers';
import { CreatePackageDialog, PackageDetailsDialog } from './packages-spec';

import type { usePackagesSpecController } from './packages-spec.packages-spec-controller';

type Model = ReturnType<typeof usePackagesSpecController>;

export function renderPackagesSpec(model: Model) {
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
    createOpen,
    setCreateOpen,
    detailPkg,
    setDetailPkg,
    deleting,
    setDeleting,
    abortRef,
    load,
    handleDelete,
    items,
    totalPages,
    totalRows,
    isInitialLoading,
  } = model;
  return (
    <Container maxWidth={false} sx={{ my: 4, px: { xs: 1, md: 3 } }}>
      {loading && <LinearProgress />}

      <Stack
        direction={{ xs: 'column', md: 'row' }}
        alignItems={{ xs: 'stretch', md: 'center' }}
        justifyContent="space-between"
        gap={1.5}
        sx={{ mb: 1.5 }}
      >
        <Stack>
          <Typography variant="h6" fontWeight={800}>
            مرسوله‌های دیجی‌کالا
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {totalRows.toLocaleString('fa-IR')} مرسوله — صفحه {page.toLocaleString('fa-IR')} از{' '}
            {totalPages.toLocaleString('fa-IR')}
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
            placeholder="فیلتر: شناسه، کد پیگیری، انبار..."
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
          <Button
            variant="contained"
            size="small"
            startIcon={<AddRoundedIcon />}
            onClick={() => setCreateOpen(true)}
          >
            مرسوله جدید
          </Button>
          <RefreshButton disabled={loading} onClick={load} />
        </Stack>
      </Stack>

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
        <Stack spacing={1}>
          {Array.from({ length: 6 }).map((_, i) => (
            <Stack
              key={i}
              direction="row"
              gap={1.5}
              alignItems="center"
              sx={{ p: 1.25, border: 1, borderColor: 'divider', borderRadius: 1 }}
            >
              <Skeleton variant="rounded" width={40} height={40} />
              <Stack flex={1} spacing={0.5}>
                <Skeleton variant="text" width="50%" />
                <Skeleton variant="text" width="30%" />
              </Stack>
              <Skeleton variant="rounded" width={100} height={28} />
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
            minWidth: 780,
            width: '100%',
            tableLayout: 'fixed',
            '& th, & td': {
              whiteSpace: 'normal',
              overflowWrap: 'anywhere',
              wordBreak: 'break-word',
              verticalAlign: 'top',
            },
          }}
        >
          <TableHead>
            <TableRow>
              <TableCell width={40}>#</TableCell>
              <TableCell width="18%">شناسه</TableCell>
              <TableCell width="14%">وضعیت</TableCell>
              <TableCell width="16%">انبار</TableCell>
              <TableCell width="20%">کالاها</TableCell>
              <TableCell width="16%">تاریخ</TableCell>
              <TableCell width={110} align="center">
                عملیات
              </TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {items.map((pkg, i) => {
              const chip = statusChip(pkg.status, pkg.status_title);
              const variantCount = pkg.items_count ?? pkg.items?.length ?? 0;
              const isDeletable = pkg.can_delete === true;
              return (
                <TableRow key={pkg.id}>
                  <TableCell>{i + 1 + (page - 1) * 50}</TableCell>
                  <TableCell>
                    <Stack spacing={0.25}>
                      <Stack direction="row" alignItems="center" gap={0.5}>
                        <Box
                          component={InventoryRoundedIcon}
                          fontSize="small"
                          sx={{ color: 'text.secondary' }}
                        />
                        <Typography variant="body2" fontFamily="monospace" fontWeight={600}>
                          {pkg.package_id || String(pkg.id)}
                        </Typography>
                      </Stack>
                      {pkg.tracking_code && (
                        <Typography variant="caption" color="text.secondary">
                          پیگیری: {pkg.tracking_code}
                        </Typography>
                      )}
                      {variantCount > 0 && (
                        <Chip
                          size="small"
                          label={`${variantCount} قلم`}
                          variant="outlined"
                          sx={{ width: 'fit-content' }}
                        />
                      )}
                    </Stack>
                  </TableCell>
                  <TableCell>
                    <Chip size="small" label={chip.label} color={chip.color} />
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2">
                      {pkg.warehouse_name || (pkg.warehouse_id ? `انبار ${pkg.warehouse_id}` : '—')}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    {pkg.items?.length ? (
                      <Stack spacing={0.25}>
                        {pkg.items.slice(0, 3).map((it, ii) => (
                          <Typography key={ii} variant="caption" color="text.secondary">
                            {it.title ?? `واریانت ${it.product_variant_id}`} ×{it.quantity}
                          </Typography>
                        ))}
                        {pkg.items.length > 3 && (
                          <Typography variant="caption" color="primary.main">
                            +{(pkg.items.length - 3).toLocaleString('fa-IR')} کالای دیگر
                          </Typography>
                        )}
                      </Stack>
                    ) : (
                      <Typography variant="caption" color="text.disabled">
                        —
                      </Typography>
                    )}
                  </TableCell>
                  <TableCell>
                    <Typography variant="caption" color="text.secondary">
                      {pkg.created_at ? formatDate(pkg.created_at) : '—'}
                    </Typography>
                  </TableCell>
                  <TableCell align="center">
                    <Stack direction="row" gap={0.25} justifyContent="center">
                      <Tooltip title="مشاهده محتوای مرسوله">
                        <IconButton size="small" color="primary" onClick={() => setDetailPkg(pkg)}>
                          <VisibilityRoundedIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip
                        title={isDeletable ? 'حذف مرسوله' : 'مرسوله ارسال شده قابل حذف نیست'}
                      >
                        <span>
                          <IconButton
                            size="small"
                            color="error"
                            disabled={!isDeletable || deleting === pkg.id}
                            onClick={() => handleDelete(pkg)}
                          >
                            {deleting === pkg.id ? (
                              <CircularProgress size={16} color="error" />
                            ) : (
                              <DeleteRoundedIcon fontSize="small" />
                            )}
                          </IconButton>
                        </span>
                      </Tooltip>
                    </Stack>
                  </TableCell>
                </TableRow>
              );
            })}
            {!isInitialLoading && !items.length && (
              <TableRow>
                <TableCell colSpan={7} align="center">
                  <Stack alignItems="center" spacing={1} sx={{ py: 4 }}>
                    <Typography variant="subtitle2">مرسوله‌ای یافت نشد</Typography>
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
          مرسوله‌های ارسال‌شده قابل حذف نیستند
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

      <CreatePackageDialog
        open={createOpen}
        vendorId={vendorId}
        onCreated={load}
        onClose={() => setCreateOpen(false)}
      />
      <PackageDetailsDialog
        pkg={detailPkg}
        vendorId={vendorId}
        onClose={() => setDetailPkg(null)}
      />
    </Container>
  );
}
