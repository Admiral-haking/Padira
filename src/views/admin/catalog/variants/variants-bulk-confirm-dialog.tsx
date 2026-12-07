'use client';

import {
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Typography,
} from '@mui/material';

import { faNumber } from '@/components/admin/admin-tokens';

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
  return (
    <Dialog
      open={open}
      onClose={() => !busy && onClose()}
      maxWidth="xs"
      fullWidth
      onTransitionEnter={() => void onLoadPresets()}
    >
      <DialogTitle>غیرفعال‌سازی گروهی</DialogTitle>
      <DialogContent>
        <Typography variant="body2">
          {faNumber(selectedCount)} واریانت غیرفعال می‌شوند و در سایت نمایش داده نخواهند شد. ادامه
          می‌دهید؟
        </Typography>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={busy}>
          انصراف
        </Button>
        <Button variant="contained" color="error" disabled={busy} onClick={onConfirm}>
          {busy ? <CircularProgress size={16} color="inherit" /> : 'تأیید غیرفعال‌سازی'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
