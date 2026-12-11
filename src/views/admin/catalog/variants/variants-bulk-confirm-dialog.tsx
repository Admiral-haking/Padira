'use client';

import { useEffect, useId } from 'react';
import { LoaderCircle } from 'lucide-react';

import { faNumber } from '@/components/admin/admin-tokens';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogOverlay, DialogTitle } from '@/components/ui/dialog';

export function VariantsBulkConfirmDialog({
  open,
  busy,
  selectedCount,
  onClose,
  onConfirm,
  onLoadPresets,
}: {
  open: boolean;
  busy: boolean;
  selectedCount: number;
  onClose: () => void;
  onConfirm: () => void;
  onLoadPresets: () => void | Promise<void>;
}) {
  const titleId = useId();

  useEffect(() => {
    if (open) void onLoadPresets();
  }, [open, onLoadPresets]);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!busy && !next) onClose();
      }}
    >
      <DialogOverlay />
      <DialogContent aria-labelledby={titleId} className="max-w-sm space-y-4">
        <DialogTitle id={titleId}>غیرفعال‌سازی گروهی</DialogTitle>
        <p className="text-sm leading-6">
          {faNumber(selectedCount)} واریانت غیرفعال می‌شوند و در سایت نمایش داده نخواهند شد. ادامه
          می‌دهید؟
        </p>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="outline" onClick={onClose} disabled={busy}>
            انصراف
          </Button>
          <Button variant="destructive" disabled={busy} onClick={onConfirm}>
            {busy ? <LoaderCircle aria-hidden="true" className="size-4 animate-spin" /> : null}
            تأیید غیرفعال‌سازی
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
