'use client';

import {
  Alert,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  Typography,
} from '@mui/material';
import type { BslArchiveController } from './archive.bsl-archive-controller';

function statusLabel(status: NonNullable<BslArchiveController['job']>['status']) {
  return {
    queued: 'در صف',
    running: 'در حال اجرا',
    succeeded: 'تأییدشده',
    partial: 'ناقص',
    pending_reconciliation: 'نیازمند بررسی مجدد',
    failed: 'ناموفق',
  }[status];
}

export default function BslArchiveDialog({
  open,
  onClose,
  selectedProductIds,
  controller,
}: {
  open: boolean;
  onClose: () => void;
  selectedProductIds: number[];
  controller: BslArchiveController;
}) {
  const preview = controller.preview;
  const job = controller.job;
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm" dir="rtl">
      <DialogTitle>بایگانی محصول باسلام</DialogTitle>
      <DialogContent dividers>
        <Stack gap={1.5}>
          <Alert severity="warning">
            بایگانی از خود سایت انجام می‌شود و تا read-back موفق، تأییدشده محسوب نمی‌شود.
          </Alert>
          <Typography variant="body2">
            {selectedProductIds.length} محصول انتخاب شده است. ابتدا پیش‌نمایش بگیرید؛ هیچ تغییری قبل
            از اجرای صف اعمال نمی‌شود.
          </Typography>
          {preview ? (
            <Stack gap={1}>
              <Alert severity="info" variant="outlined">
                {preview.considered} محصول برای بایگانی آماده است.
                {preview.errors.length ? ` ${preview.errors.length} مورد خطا دارد.` : ''}
              </Alert>
              <Stack gap={0.5} sx={{ maxHeight: 220, overflow: 'auto' }}>
                {preview.plan.map((item) => (
                  <Stack
                    key={item.bslProductId}
                    direction="row"
                    justifyContent="space-between"
                    gap={1}
                    sx={{ p: 0.75, border: 1, borderColor: 'divider', borderRadius: 1 }}
                  >
                    <Typography variant="body2" noWrap sx={{ minWidth: 0 }}>
                      {item.displayName || `#${item.bslProductId}`}
                    </Typography>
                    <Chip size="small" label={`${item.variantCount} تنوع`} />
                  </Stack>
                ))}
              </Stack>
              {preview.errors.map((error) => (
                <Typography
                  key={`${error.bslProductId}-${error.reason}`}
                  variant="caption"
                  color="error"
                >
                  #{error.bslProductId}: {error.reason}
                </Typography>
              ))}
            </Stack>
          ) : null}
          {job ? (
            <Alert
              severity={
                job.status === 'succeeded' ? 'success' : job.status === 'failed' ? 'error' : 'info'
              }
            >
              وضعیت عملیات: {statusLabel(job.status)}
              {job.result
                ? ` — ${job.result.archived ?? 0} تأییدشده از ${job.result.considered ?? 0}`
                : ''}
              {job.lastError ? ` — ${job.lastError}` : ''}
            </Alert>
          ) : null}
          {job?.result?.errors?.length ? (
            <Stack gap={0.5} sx={{ maxHeight: 180, overflow: 'auto' }}>
              {job.result.errors.map((error) => (
                <Typography
                  key={`${error.bslProductId}-${error.reason}`}
                  variant="caption"
                  color="error"
                >
                  #{error.bslProductId}: {error.reason}
                </Typography>
              ))}
            </Stack>
          ) : null}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>بستن</Button>
        <Button
          variant="outlined"
          color="warning"
          disabled={!selectedProductIds.length || controller.previewBusy || controller.queueing}
          onClick={() => void controller.runPreview(selectedProductIds)}
        >
          {controller.previewBusy ? 'در حال بررسی…' : 'پیش‌نمایش بایگانی'}
        </Button>
        <Button
          variant="contained"
          color="warning"
          disabled={
            !preview ||
            preview.errors.length > 0 ||
            preview.considered === 0 ||
            controller.queueing ||
            controller.isActive
          }
          onClick={() => void controller.enqueue(selectedProductIds)}
        >
          {controller.queueing ? 'در حال افزودن…' : 'تأیید و افزودن به صف'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
