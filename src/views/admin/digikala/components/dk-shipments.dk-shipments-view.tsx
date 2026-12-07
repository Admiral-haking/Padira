'use client';
import { RefreshButton } from '@/components/refresh';
import JalaliDateField from '@/components/jalali-date-field';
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
import LocalShippingRoundedIcon from '@mui/icons-material/LocalShippingRounded';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import DialogCloseButton from './dialog-close-button';
import {
  DkShipment,
  DkShipmentsData,
  STATUS_LABEL,
  formatDate,
  CreateShipmentDialog,
} from './dk-shipments';

import type { useDkShipmentsController } from './dk-shipments.dk-shipments-controller';

type Model = ReturnType<typeof useDkShipmentsController>;

export function renderDkShipments(model: Model) {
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
            مرسله‌های DK دیجی‌کالا
          </Typography>
          <Typography variant="caption" color="text.secondary">
            تحویل کالا به دیجی‌کالا — {totalRows.toLocaleString('fa-IR')} مرسله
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
            placeholder="فیلتر: شناسه، وضعیت، شهر..."
            slotProps={{
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchRoundedIcon fontSize="small" />
                  </InputAdornment>
                ),
              },
            }}
            sx={{ minWidth: { xs: '100%', sm: 260 } }}
          />
          <Button
            variant="contained"
            size="small"
            startIcon={<AddRoundedIcon />}
            onClick={() => setCreateOpen(true)}
          >
            مرسله DK جدید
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
          {Array.from({ length: 5 }).map((_, i) => (
            <Stack
              key={i}
              direction="row"
              gap={1.5}
              alignItems="center"
              sx={{ p: 1.25, border: 1, borderColor: 'divider', borderRadius: 1 }}
            >
              <Skeleton variant="rounded" width={36} height={36} />
              <Stack flex={1} spacing={0.5}>
                <Skeleton variant="text" width="45%" />
                <Skeleton variant="text" width="28%" />
              </Stack>
              <Skeleton variant="rounded" width={90} height={28} />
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
            minWidth: 720,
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
              <TableCell width="18%">شناسه مرسله</TableCell>
              <TableCell width="14%">وضعیت</TableCell>
              <TableCell width="18%">انبار مبدأ</TableCell>
              <TableCell width="16%">تاریخ جمع‌آوری</TableCell>
              <TableCell width="18%">تاریخ ایجاد</TableCell>
              <TableCell width={60} align="center">
                حذف
              </TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {items.map((s, i) => {
              const sLabel = STATUS_LABEL[s.status];
              const canDelete = s.can_delete === true;
              const pkgCount = s.packages_count ?? s.packages?.length ?? 0;
              return (
                <TableRow key={s.id}>
                  <TableCell>{i + 1 + (page - 1) * 50}</TableCell>
                  <TableCell>
                    <Stack direction="row" alignItems="center" gap={0.5}>
                      <Box
                        component={LocalShippingRoundedIcon}
                        fontSize="small"
                        sx={{ color: 'text.secondary' }}
                      />
                      <Typography variant="body2" fontFamily="monospace" fontWeight={600}>
                        {s.shipment_number || s.shipment_id || s.id}
                      </Typography>
                    </Stack>
                    {pkgCount > 0 && (
                      <Chip
                        size="small"
                        label={`${pkgCount} مرسوله`}
                        variant="outlined"
                        sx={{ mt: 0.5, width: 'fit-content' }}
                      />
                    )}
                  </TableCell>
                  <TableCell>
                    <Chip
                      size="small"
                      label={sLabel?.label || s.status_title || s.status}
                      color={sLabel?.color ?? 'default'}
                    />
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2">{s.pickup_warehouse_title || '—'}</Typography>
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2">
                      {s.pickup_date ? formatDate(s.pickup_date) : '—'}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Typography variant="caption" color="text.secondary">
                      {formatDate(s.created_at)}
                    </Typography>
                  </TableCell>
                  <TableCell align="center">
                    <Tooltip title={canDelete ? 'حذف مرسله DK' : 'این مرسله قابل حذف نیست'}>
                      <span>
                        <IconButton
                          size="small"
                          color="error"
                          disabled={!canDelete || deleting === s.id}
                          onClick={() => handleDelete(s)}
                        >
                          {deleting === s.id ? (
                            <CircularProgress size={16} color="error" />
                          ) : (
                            <DeleteRoundedIcon fontSize="small" />
                          )}
                        </IconButton>
                      </span>
                    </Tooltip>
                  </TableCell>
                </TableRow>
              );
            })}
            {!isInitialLoading && !items.length && (
              <TableRow>
                <TableCell colSpan={7} align="center">
                  <Stack alignItems="center" spacing={1} sx={{ py: 4 }}>
                    <Typography variant="subtitle2">مرسله DK یافت نشد</Typography>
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
          مرسله‌های DK برای تحویل کالا از فروشنده به انبار دیجی‌کالا استفاده می‌شوند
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
      </Stack>

      <CreateShipmentDialog
        open={createOpen}
        vendorId={vendorId}
        onCreated={load}
        onClose={() => setCreateOpen(false)}
      />
    </Container>
  );
}
