'use client';

import { axiosRequest } from '@/utils/axios-request';
import { usePackageDetailsDialogController } from './packages-spec.package-details-dialog-controller';
import { renderPackageDetailsDialog } from './packages-spec.package-details-dialog-view';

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

// ─── create dialog ──────────────────────────────────────────────────────────

export function CreatePackageDialog({
  open,
  vendorId,
  onCreated,
  onClose,
}: {
  open: boolean;
  vendorId: string;
  onCreated: () => void;
  onClose: () => void;
}) {
  // POST /packages takes no warehouse field, so the old selector was dead UI.
  // Choosing a warehouse and its capacity slot now lives in «انبارها و ظرفیت».
  const [rows, setRows] = useState([{ variant_id: '', quantity: '1' }]);
  const [busy, setBusy] = useState(false);

  async function handleCreate() {
    const variantItems = rows
      .filter((r) => r.variant_id.trim())
      .map((r) => ({
        variant_id: String(Number(r.variant_id)),
        count: String(Number(r.quantity) || 1),
      }));
    if (!variantItems.length) {
      toast.error('حداقل یک واریانت وارد کنید');
      return;
    }

    setBusy(true);
    try {
      // Per the DK Open API: { packages: { "<key>": { items:[{variant_id,count}],
      // delivery_type } }, package_type }.
      const r = await axiosRequest(
        `/api/digikala/open-api/packages?vendorId=${encodeURIComponent(vendorId)}`,
        {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            packages: {
              '1': {
                items: variantItems,
                delivery_type: 'seller',
              },
            },
            package_type: 'consignment',
          }),
        },
      );
      const json = await r.json().catch(() => null);
      if (!r.ok) throw new Error(json?.error || json?.data?.message || `خطای ${r.status}`);
      toast.success('مرسوله ایجاد شد');
      onCreated();
      onClose();
      setRows([{ variant_id: '', quantity: '1' }]);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'خطا در ایجاد مرسوله');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ position: 'relative', pr: 6 }}>
        ایجاد مرسوله جدید
        <DialogCloseButton onClose={onClose} disabled={busy} />
      </DialogTitle>
      <Divider />
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          <Typography variant="subtitle2">واریانت‌های مرسوله:</Typography>
          {rows.map((row, i) => (
            <Stack key={i} direction="row" gap={1}>
              <TextField
                size="small"
                label="شناسه واریانت"
                value={row.variant_id}
                type="number"
                onChange={(e) =>
                  setRows((p) =>
                    p.map((r, j) => (j === i ? { ...r, variant_id: e.target.value } : r)),
                  )
                }
                sx={{ flex: 2 }}
              />
              <TextField
                size="small"
                label="تعداد"
                value={row.quantity}
                type="number"
                onChange={(e) =>
                  setRows((p) =>
                    p.map((r, j) => (j === i ? { ...r, quantity: e.target.value } : r)),
                  )
                }
                sx={{ flex: 1 }}
                slotProps={{ input: { inputProps: { min: 1 } } }}
              />
              {rows.length > 1 && (
                <IconButton
                  size="small"
                  color="error"
                  onClick={() => setRows((p) => p.filter((_, j) => j !== i))}
                >
                  <DeleteRoundedIcon fontSize="small" />
                </IconButton>
              )}
            </Stack>
          ))}
          <Button
            size="small"
            startIcon={<AddRoundedIcon />}
            onClick={() => setRows((p) => [...p, { variant_id: '', quantity: '1' }])}
          >
            افزودن واریانت
          </Button>
        </Stack>
      </DialogContent>
      <Divider />
      <DialogActions>
        <Button onClick={onClose} disabled={busy}>
          لغو
        </Button>
        <Button variant="contained" onClick={handleCreate} disabled={busy}>
          {busy ? <CircularProgress size={16} /> : 'ایجاد مرسوله'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

// ─── package details dialog (contents) ───────────────────────────────────────

export function PackageDetailsDialog({
  pkg,
  vendorId,
  onClose,
}: {
  pkg: PackageItem | null;
  vendorId: string;
  onClose: () => void;
}) {
  const model = usePackageDetailsDialogController({ pkg, vendorId, onClose });
  return renderPackageDetailsDialog(model);
}

// ─── main component ─────────────────────────────────────────────────────────

export default function PackagesSpec({ vendorId }: { vendorId: string }) {
  const model = usePackagesSpecController({ vendorId });
  return renderPackagesSpec(model);
}
