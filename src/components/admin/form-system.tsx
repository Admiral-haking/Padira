'use client';

import { useEffect, useId, useRef } from 'react';
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Drawer,
  IconButton,
  Stack,
  Typography,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';

const DEFAULT_DISCARD_MESSAGE = 'تغییرات ذخیره نشده‌اند. آیا می‌خواهید خارج شوید؟';
export function AdminFormSection({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <Box component="section" aria-labelledby={`form-section-${title}`} sx={{ mb: 3 }}>
      <Typography id={`form-section-${title}`} variant="h6" sx={{ mb: 0.5 }}>
        {title}
      </Typography>
      {description ? (
        <Typography color="text.secondary" variant="body2" sx={{ mb: 2 }}>
          {description}
        </Typography>
      ) : null}
      {children}
    </Box>
  );
}
export function AdminFormFieldGroup({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <Box component="fieldset" sx={{ border: 0, p: 0, m: 0, minWidth: 0 }}>
      <Typography component="legend" variant="subtitle2" sx={{ mb: 1 }}>
        {label}
      </Typography>
      <Stack gap={2}>{children}</Stack>
    </Box>
  );
}
export function AdminFormErrorSummary({
  error,
  title = 'فرم با خطا روبه‌رو شد',
}: {
  error?: React.ReactNode;
  title?: string;
}) {
  if (!error) return null;
  return (
    <Alert severity="error" role="alert" aria-live="polite" sx={{ mb: 2 }}>
      {title}: {error}
    </Alert>
  );
}
export function AdminSubmitButton({
  submitting = false,
  isSubmitting = false,
  children = 'ذخیره',
  ...props
}: React.ComponentProps<typeof Button> & { submitting?: boolean; isSubmitting?: boolean }) {
  const pending = submitting || isSubmitting;
  return (
    <Button
      {...props}
      type="submit"
      disabled={pending || props.disabled}
      aria-busy={pending || undefined}
      sx={{ minHeight: 44, ...props.sx }}
    >
      {pending ? 'در حال ذخیره…' : children}
    </Button>
  );
}
export function AdminFormActions({
  submitting = false,
  dirty = false,
  onCancel,
  cancelLabel = 'انصراف',
  children,
}: {
  submitting?: boolean;
  dirty?: boolean;
  onCancel?: () => void;
  cancelLabel?: string;
  children?: React.ReactNode;
}) {
  return (
    <Stack
      direction="row"
      gap={1}
      sx={{
        mt: 3,
        position: { md: 'sticky' },
        bottom: { md: 0 },
        py: 1,
        bgcolor: 'background.paper',
        zIndex: 1,
      }}
    >
      <AdminSubmitButton submitting={submitting}>{children ?? 'ذخیره'}</AdminSubmitButton>
      {onCancel ? (
        <Button
          type="button"
          variant="outlined"
          disabled={submitting}
          onClick={onCancel}
          sx={{ minHeight: 44 }}
        >
          {dirty ? `${cancelLabel} (تغییرات ذخیره‌نشده)` : cancelLabel}
        </Button>
      ) : null}
    </Stack>
  );
}
export function AdminConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'تأیید',
  cancelLabel = 'انصراف',
  onConfirm,
  onCancel,
  destructive = false,
}: {
  open: boolean;
  title: string;
  description: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
  destructive?: boolean;
}) {
  const titleId = useId();
  const descriptionId = useId();
  return (
    <Dialog
      open={open}
      onClose={onCancel}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      fullWidth
      maxWidth="xs"
    >
      <DialogTitle id={titleId}>{title}</DialogTitle>
      <DialogContent id={descriptionId}>{description}</DialogContent>
      <DialogActions>
        <Button onClick={onCancel} sx={{ minHeight: 44 }}>
          {cancelLabel}
        </Button>
        <Button
          onClick={onConfirm}
          color={destructive ? 'error' : 'primary'}
          variant="contained"
          sx={{ minHeight: 44 }}
        >
          {confirmLabel}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
export function AdminDrawer({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const titleId = useId();
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (open) headingRef.current?.focus();
  }, [open]);
  return (
    <Drawer
      anchor="right"
      open={open}
      onClose={onClose}
      PaperProps={{ component: 'section', 'aria-labelledby': titleId }}
    >
      <Stack sx={{ width: { xs: '100vw', sm: 480 }, maxWidth: '100vw', p: 2 }} gap={2}>
        <Stack direction="row" alignItems="center" justifyContent="space-between">
          <Typography ref={headingRef} tabIndex={-1} id={titleId} variant="h6">
            {title}
          </Typography>
          <IconButton onClick={onClose} aria-label="بستن" sx={{ minWidth: 44, minHeight: 44 }}>
            <CloseIcon />
          </IconButton>
        </Stack>
        {children}
      </Stack>
    </Drawer>
  );
}
export function useAdminUnsavedChangesGuard(isDirty: boolean, message = DEFAULT_DISCARD_MESSAGE) {
  useEffect(() => {
    if (!isDirty) return undefined;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = message;
      return message;
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty, message]);
  return {
    isDirty,
    confirmDiscard: (onContinue: () => void) => {
      if (!isDirty || window.confirm(message)) onContinue();
    },
  };
}
