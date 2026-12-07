import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  Typography,
} from '@mui/material';
import type { ReactNode } from 'react';
import StatusBadge from '@/components/admin/status-badge';
import { adminReadoutSx, faNumber } from '@/components/admin/admin-tokens';

export function ProductThumbnail({
  src,
  alt,
  size = 48,
}: {
  src?: string | null;
  alt: string;
  size?: number;
}) {
  return src ? (
    <Box
      component="img"
      src={src}
      alt={alt}
      width={size}
      height={size}
      loading="lazy"
      sx={{
        flexShrink: 0,
        borderRadius: 1,
        objectFit: 'contain',
        bgcolor: 'background.default',
        border: '1px solid',
        borderColor: 'divider',
      }}
    />
  ) : (
    <Box
      role="img"
      aria-label={`${alt} — تصویر ثبت نشده`}
      sx={{
        width: size,
        height: size,
        flexShrink: 0,
        borderRadius: 1,
        bgcolor: 'action.hover',
        border: '1px dashed',
        borderColor: 'divider',
      }}
    />
  );
}

export function ProductIdentity({
  title,
  sku,
  barcode,
  secondary,
}: {
  title: string;
  sku?: string | null;
  barcode?: string | null;
  secondary?: ReactNode;
}) {
  return (
    <Stack sx={{ minWidth: 0 }} spacing={0.25}>
      <Typography sx={{ fontWeight: 700, overflowWrap: 'anywhere' }}>{title}</Typography>
      <Typography
        component="span"
        variant="caption"
        dir="ltr"
        sx={{ ...adminReadoutSx, overflowWrap: 'anywhere' }}
      >
        SKU: {sku || 'ثبت نشده'} · بارکد: {barcode || 'ثبت نشده'}
      </Typography>
      {secondary}
    </Stack>
  );
}

export function InventoryStatus({
  available,
  threshold = 0,
  unknown = false,
}: {
  available?: number | null;
  threshold?: number | null;
  unknown?: boolean;
}) {
  if (unknown || available == null || !Number.isFinite(available))
    return <StatusBadge tone="neutral" label="وضعیت نامشخص" />;
  if (available <= 0) return <StatusBadge tone="critical" label="ناموجود" />;
  if (available <= Math.max(0, threshold ?? 0))
    return <StatusBadge tone="warning" label={`کم‌موجودی: ${faNumber(available)}`} />;
  return <StatusBadge tone="success" label={`قابل‌فروش: ${faNumber(available)}`} />;
}

export function ReservationBreakdown({
  reservations,
}: {
  reservations: { site?: number; digikala?: number; snapp?: number; basalaam?: number };
}) {
  const rows = [
    ['سایت', reservations.site],
    ['دیجی‌کالا', reservations.digikala],
    ['باسلام', reservations.basalaam],
  ].filter(([, value]) => Number(value ?? 0) > 0);
  return (
    <Stack direction="row" flexWrap="wrap" useFlexGap sx={{ gap: 0.5 }} aria-label="تفکیک رزروها">
      {rows.length ? (
        rows.map(([label, value]) => (
          <StatusBadge
            key={String(label)}
            tone="neutral"
            label={`${label}: ${faNumber(Number(value))}`}
          />
        ))
      ) : (
        <Typography variant="caption" color="text.secondary">
          رزروی ثبت نشده است.
        </Typography>
      )}
    </Stack>
  );
}

export function ConflictState({ onRefresh }: { onRefresh?: () => void }) {
  return (
    <Alert
      severity="warning"
      role="alert"
      action={
        onRefresh ? (
          <Button size="small" onClick={onRefresh}>
            بارگذاری مجدد
          </Button>
        ) : undefined
      }
    >
      این ردیف در زمان ویرایش تغییر کرده است؛ مقدار جدید را بررسی کنید.
    </Alert>
  );
}

export function ConfirmInventoryChangeDialog({
  open,
  title = 'تأیید تغییر موجودی',
  description,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  title?: string;
  description: ReactNode;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <Dialog open={open} onClose={onCancel} aria-labelledby="inventory-change-title">
      <DialogTitle id="inventory-change-title">{title}</DialogTitle>
      <DialogContent dividers>
        <Typography>{description}</Typography>
      </DialogContent>
      <DialogActions>
        <Button onClick={onCancel}>انصراف</Button>
        <Button variant="contained" onClick={onConfirm}>
          تأیید تغییر
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export function BulkSelectionToolbar({
  selectedCount,
  resultCount,
  syncing,
  disabled,
  onSync,
}: {
  selectedCount: number;
  resultCount: number;
  syncing: boolean;
  disabled?: boolean;
  onSync: () => void;
}) {
  return (
    <Stack
      direction={{ xs: 'column', sm: 'row' }}
      alignItems={{ xs: 'stretch', sm: 'center' }}
      spacing={1}
      role="toolbar"
      aria-label="عملیات گروهی موجودی"
    >
      <Button variant="contained" disabled={disabled || !selectedCount || syncing} onClick={onSync}>
        {syncing ? 'در حال ارسال…' : `همگام‌سازی گروهی (${faNumber(selectedCount)})`}
      </Button>
      <StatusBadge tone="neutral" label={`${faNumber(resultCount)} نتیجه`} />
    </Stack>
  );
}

export function MarketplaceStockSummary({
  services,
}: {
  services: Record<string, Array<{ quantity: number }>>;
}) {
  return (
    <Stack
      direction="row"
      flexWrap="wrap"
      useFlexGap
      sx={{ gap: 0.5 }}
      aria-label="موجودی مارکت‌پلیس‌ها"
    >
      {Object.entries(services).map(([name, rows]) => (
        <StatusBadge
          key={name}
          tone="neutral"
          label={`${name}: ${faNumber(rows.reduce((sum, row) => sum + Number(row.quantity || 0), 0))}`}
        />
      ))}
    </Stack>
  );
}

export function InventoryHistory({
  version,
  changedAt,
  reason,
}: {
  version?: number;
  changedAt?: string;
  reason?: string;
}) {
  if (version == null && !changedAt && !reason) return null;
  return (
    <Stack spacing={0.25} aria-label="آخرین تغییر موجودی">
      <Typography variant="caption" color="text.secondary">
        {version != null ? `نسخه موجودی: ${faNumber(version)}` : 'نسخه موجودی نامشخص'}
      </Typography>
      {changedAt ? (
        <Typography variant="caption" color="text.secondary">
          زمان: {changedAt}
        </Typography>
      ) : null}
      {reason ? (
        <Typography variant="caption" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
          دلیل: {reason}
        </Typography>
      ) : null}
    </Stack>
  );
}
