import { useId, type ReactNode } from 'react';

import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogOverlay,
  DialogTitle,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import StatusBadge from '@/components/admin/status-badge';
import { faNumber } from '@/components/admin/admin-tokens';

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
    <img
      src={src}
      alt={alt}
      width={size}
      height={size}
      loading="lazy"
      className="shrink-0 rounded-md border border-border bg-background object-contain"
    />
  ) : (
    <span
      role="img"
      aria-label={`${alt} — تصویر ثبت نشده`}
      style={{ width: size, height: size }}
      className="block shrink-0 rounded-md border border-dashed border-border bg-muted"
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
    <div className="min-w-0 space-y-0.5">
      <p className="break-words font-bold">{title}</p>
      <span dir="ltr" className="block break-words text-xs text-muted-foreground">
        SKU: {sku || 'ثبت نشده'} · بارکد: {barcode || 'ثبت نشده'}
      </span>
      {secondary}
    </div>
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
  if (unknown || available == null || !Number.isFinite(available)) {
    return <StatusBadge tone="neutral" label="وضعیت نامشخص" />;
  }
  if (available <= 0) return <StatusBadge tone="critical" label="ناموجود" />;
  if (available <= Math.max(0, threshold ?? 0)) {
    return <StatusBadge tone="warning" label={`کم‌موجودی: ${faNumber(available)}`} />;
  }
  return <StatusBadge tone="success" label={`قابل‌فروش: ${faNumber(available)}`} />;
}

export function ReservationBreakdown({
  reservations,
}: {
  reservations: { site?: number; digikala?: number; snapp?: number; basalaam?: number };
}) {
  const site = Number(reservations.site ?? 0);
  return site > 0 ? (
    <div className="flex flex-wrap gap-1" aria-label="تفکیک رزروها">
      <StatusBadge tone="neutral" label={`سایت: ${faNumber(site)}`} />
    </div>
  ) : (
    <span className="text-xs text-muted-foreground">رزروی ثبت نشده است.</span>
  );
}

export function ConflictState({ onRefresh }: { onRefresh?: () => void }) {
  return (
    <Alert className="border-warning/40 bg-warning/10 text-warning-foreground" role="alert">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span>این ردیف در زمان ویرایش تغییر کرده است؛ مقدار جدید را بررسی کنید.</span>
        {onRefresh ? (
          <Button size="sm" variant="outline" onClick={onRefresh}>
            بارگذاری مجدد
          </Button>
        ) : null}
      </div>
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
  const titleId = useId();
  const descriptionId = `${titleId}-description`;
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onCancel()}>
      <DialogOverlay />
      <DialogContent
        className="max-w-md"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
      >
        <DialogTitle id={titleId}>{title}</DialogTitle>
        <DialogDescription id={descriptionId} className="mt-2">
          {description}
        </DialogDescription>
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="outline" onClick={onCancel}>
            انصراف
          </Button>
          <Button onClick={onConfirm}>تأیید تغییر</Button>
        </div>
      </DialogContent>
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
    <div
      className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center"
      role="toolbar"
      aria-label="عملیات گروهی موجودی"
    >
      <Button disabled={disabled || !selectedCount || syncing} onClick={onSync}>
        {syncing ? 'در حال ارسال…' : `همگام‌سازی گروهی (${faNumber(selectedCount)})`}
      </Button>
      <Badge variant="outline">{faNumber(resultCount)} نتیجه</Badge>
    </div>
  );
}

/** Kept as a compatibility surface; external marketplace stock panels are disabled in Padira. */
export function MarketplaceStockSummary({
  services: _services,
}: {
  services: Record<string, Array<{ quantity: number }>>;
}) {
  return null;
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
    <div className="space-y-0.5" aria-label="آخرین تغییر موجودی">
      <p className="text-xs text-muted-foreground">
        {version != null ? `نسخه موجودی: ${faNumber(version)}` : 'نسخه موجودی نامشخص'}
      </p>
      {changedAt ? <p className="text-xs text-muted-foreground">زمان: {changedAt}</p> : null}
      {reason ? <p className="break-words text-xs text-muted-foreground">دلیل: {reason}</p> : null}
    </div>
  );
}
