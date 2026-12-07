'use client';

import { axiosRequest } from '@/utils/axios-request';
import { useDkShipmentsController } from './dk-shipments.dk-shipments-controller';
import { renderDkShipments } from './dk-shipments.dk-shipments-view';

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

export interface DkShipment {
  id: number;
  shipment_number?: string;
  status: string;
  created_at: string;
  pickup_warehouse_title?: string;
  pickup_date?: string;
  cost?: number;
  total_volume?: number;
  total_weight?: number;
  can_delete?: boolean;
  // Kept for backwards compatibility with any older cached payload.
  shipment_id?: string | number;
  status_title?: string;
  city_title?: string;
  time_scope_title?: string;
  packages_count?: number;
  packages?: { package_id: string | number }[];
  label_url?: string;
}

export interface DkShipmentsData {
  pager?: { page: number; item_per_page: number; total_pages: number; total_rows: number };
  items: DkShipment[];
}

export const STATUS_LABEL: Record<
  string,
  { label: string; color: 'default' | 'info' | 'success' | 'warning' | 'error' | 'primary' }
> = {
  new: { label: 'جدید', color: 'info' },
  received: { label: 'دریافت شده', color: 'success' },
  partially_received: { label: 'دریافت ناقص', color: 'warning' },
  rejected: { label: 'رد شده', color: 'error' },
  error: { label: 'خطا', color: 'error' },
  deleted: { label: 'حذف شده', color: 'default' },
};

export function formatDate(iso?: string) {
  if (!iso) return '—';
  try {
    return new Intl.DateTimeFormat('fa-IR', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

// ─── create shipment dialog ──────────────────────────────────────────────────

export function CreateShipmentDialog({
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
  const [packageIds, setPackageIds] = useState('');
  const [warehouseId, setWarehouseId] = useState('');
  const [pickupDate, setPickupDate] = useState('');
  const [timeScope, setTimeScope] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleCreate() {
    const pkgList = packageIds
      .split(',')
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isFinite(n) && n > 0);
    if (!pkgList.length) {
      toast.error('حداقل یک شناسه بسته وارد کنید');
      return;
    }

    setBusy(true);
    try {
      // Per the DK Open API: { package_ids:[...], warehouse_id?, pickup_date?
      // (ISO), time_scope? ("10-12") }.
      const body: Record<string, unknown> = { package_ids: pkgList };
      if (Number(warehouseId)) body.warehouse_id = Number(warehouseId);
      if (pickupDate) body.pickup_date = new Date(pickupDate).toISOString();
      if (timeScope.trim()) body.time_scope = timeScope.trim();

      const r = await axiosRequest(
        `/api/digikala/open-api/shipments/dk?vendorId=${encodeURIComponent(vendorId)}`,
        {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        },
      );
      const json = await r.json().catch(() => null);
      if (!r.ok) throw new Error(json?.error || json?.data?.message || `خطای ${r.status}`);
      toast.success('بارنامه DK ایجاد شد');
      onCreated();
      onClose();
      setPackageIds('');
      setWarehouseId('');
      setPickupDate('');
      setTimeScope('');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'خطا در ایجاد بارنامه');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ position: 'relative', pr: 6 }}>
        ایجاد بارنامه DK جدید
        <DialogCloseButton onClose={onClose} />
      </DialogTitle>
      <Divider />
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          <TextField
            size="small"
            label="شناسه بسته‌ها (package_ids)"
            value={packageIds}
            onChange={(e) => setPackageIds(e.target.value)}
            fullWidth
            helperText="با ویرگول جدا کنید: 123, 456, 789"
          />
          <TextField
            size="small"
            label="شناسه انبار (اختیاری)"
            value={warehouseId}
            onChange={(e) => setWarehouseId(e.target.value)}
            type="number"
            fullWidth
            helperText="warehouse_id — انبار مبدأ"
          />
          <JalaliDateField
            size="small"
            label="تاریخ جمع‌آوری (اختیاری)"
            value={pickupDate}
            onChange={setPickupDate}
            withTime
            fullWidth
          />
          <TextField
            size="small"
            label="بازه ساعتی (اختیاری)"
            value={timeScope}
            onChange={(e) => setTimeScope(e.target.value)}
            fullWidth
            helperText="مثلاً: 10-12"
          />
        </Stack>
      </DialogContent>
      <Divider />
      <DialogActions>
        <Button onClick={onClose} disabled={busy}>
          لغو
        </Button>
        <Button variant="contained" onClick={handleCreate} disabled={busy}>
          {busy ? <CircularProgress size={16} /> : 'ایجاد مرسله'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

// ─── main component ─────────────────────────────────────────────────────────

export default function DkShipments({ vendorId }: { vendorId: string }) {
  const model = useDkShipmentsController({ vendorId });
  return renderDkShipments(model);
}
