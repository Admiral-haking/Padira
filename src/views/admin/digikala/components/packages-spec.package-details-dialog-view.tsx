'use client';
import { usePackagesSpecController } from './packages-spec.packages-spec-controller';
import { renderPackagesSpec } from './packages-spec.packages-spec-view';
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
import { CreatePackageDialog } from './packages-spec';

import type { usePackageDetailsDialogController } from './packages-spec.package-details-dialog-controller';

type Model = ReturnType<typeof usePackageDetailsDialogController>;

export function renderPackageDetailsDialog(model: Model) {
  const {
    pkg,
    vendorId,
    onClose,
    loading,
    setLoading,
    error,
    setError,
    items,
    setItems,
    info,
    setInfo,
    totalQty,
  } = model;
  return (
    <Dialog open={Boolean(pkg)} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ position: 'relative', pr: 6 }}>
        <Stack direction="row" alignItems="center" gap={1}>
          <InventoryRoundedIcon fontSize="small" />
          <span>محتوای مرسوله {pkg?.package_id || pkg?.id}</span>
        </Stack>
        <DialogCloseButton onClose={onClose} />
      </DialogTitle>
      <Divider />
      <DialogContent>
        {loading && <LinearProgress sx={{ mb: 2 }} />}
        {error && (
          <Typography variant="body2" color="error.main" sx={{ py: 2 }}>
            {error}
          </Typography>
        )}
        {!loading && !error && (
          <Stack spacing={1.5}>
            <Stack direction="row" gap={1} flexWrap="wrap">
              {pkg?.status_title && (
                <Chip
                  size="small"
                  label={pkg.status_title}
                  color={statusChip(pkg.status, pkg.status_title).color}
                />
              )}
              {pkg?.warehouse_name && (
                <Chip size="small" variant="outlined" label={`انبار: ${pkg.warehouse_name}`} />
              )}
              <Chip
                size="small"
                variant="outlined"
                label={`${items.length.toLocaleString('fa-IR')} قلم — ${totalQty.toLocaleString('fa-IR')} عدد`}
              />
              {Boolean(info?.package_number || info?.tracking_code) && (
                <Chip
                  size="small"
                  variant="outlined"
                  label={`پیگیری: ${String(info?.package_number ?? info?.tracking_code)}`}
                />
              )}
            </Stack>
            <Divider />
            {items.length === 0 ? (
              <Typography
                variant="body2"
                color="text.secondary"
                sx={{ py: 3, textAlign: 'center' }}
              >
                قلمی برای این مرسوله یافت نشد
              </Typography>
            ) : (
              <Stack spacing={1}>
                {items.map((it, i) => (
                  <Stack
                    key={i}
                    direction="row"
                    gap={1.25}
                    alignItems="center"
                    sx={{ p: 1, border: 1, borderColor: 'divider', borderRadius: 1.5 }}
                  >
                    {it.image ? (
                      <Box
                        component="img"
                        src={it.image}
                        width={48}
                        height={48}
                        sx={{ borderRadius: 1, flexShrink: 0, objectFit: 'cover' }}
                      />
                    ) : (
                      <Box
                        sx={{
                          width: 48,
                          height: 48,
                          borderRadius: 1,
                          bgcolor: 'action.hover',
                          flexShrink: 0,
                          display: 'grid',
                          placeItems: 'center',
                        }}
                      >
                        <InventoryRoundedIcon fontSize="small" color="disabled" />
                      </Box>
                    )}
                    <Stack flex={1} minWidth={0} spacing={0.25}>
                      <Typography variant="body2" fontWeight={600} title={it.title}>
                        {it.title || `واریانت ${it.product_variant_id}`}
                      </Typography>
                      <Stack direction="row" gap={1} flexWrap="wrap">
                        {Boolean(it.dkpc) && (
                          <Typography
                            variant="caption"
                            color="text.secondary"
                            fontFamily="monospace"
                          >
                            DKPC: {String(it.dkpc)}
                          </Typography>
                        )}
                        {Boolean(it.price) && (
                          <Typography variant="caption" color="success.main">
                            {Math.round(Number(it.price) / 10).toLocaleString('fa-IR')} ت
                          </Typography>
                        )}
                      </Stack>
                    </Stack>
                    <Chip
                      size="small"
                      color="primary"
                      variant="outlined"
                      label={`×${(it.quantity ?? 0).toLocaleString('fa-IR')}`}
                    />
                  </Stack>
                ))}
              </Stack>
            )}
          </Stack>
        )}
      </DialogContent>
      <Divider />
      <DialogActions>
        <Button onClick={onClose}>بستن</Button>
      </DialogActions>
    </Dialog>
  );
}
