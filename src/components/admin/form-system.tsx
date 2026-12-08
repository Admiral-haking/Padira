'use client';

import { X } from 'lucide-react';
import { useEffect, useId, useRef, type ComponentProps, type ReactNode } from 'react';

import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogOverlay,
  DialogTitle,
} from '@/components/ui/dialog';
import { Drawer, DrawerContent, DrawerOverlay, DrawerTitle } from '@/components/ui/drawer';
import { cn } from '@/lib/utils';

const DEFAULT_DISCARD_MESSAGE = 'تغییرات ذخیره نشده‌اند. آیا می‌خواهید خارج شوید؟';

export function AdminFormSection({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={`form-section-${title}`} className="mb-6">
      <h2 id={`form-section-${title}`} className="mb-1 text-lg font-bold">
        {title}
      </h2>
      {description ? <p className="mb-4 text-sm text-muted-foreground">{description}</p> : null}
      {children}
    </section>
  );
}

export function AdminFormFieldGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <fieldset className="m-0 min-w-0 border-0 p-0">
      <legend className="mb-2 text-sm font-semibold">{label}</legend>
      <div className="space-y-4">{children}</div>
    </fieldset>
  );
}

export function AdminFormErrorSummary({
  error,
  title = 'فرم با خطا روبه‌رو شد',
}: {
  error?: ReactNode;
  title?: string;
}) {
  if (!error) return null;
  return (
    <Alert
      role="alert"
      aria-live="polite"
      className="mb-4 border-destructive/30 bg-destructive/10 text-destructive"
    >
      {title}: {error}
    </Alert>
  );
}

export function AdminSubmitButton({
  submitting = false,
  isSubmitting = false,
  children = 'ذخیره',
  startIcon,
  ...props
}: ComponentProps<typeof Button> & {
  submitting?: boolean;
  isSubmitting?: boolean;
  startIcon?: ReactNode;
}) {
  const pending = submitting || isSubmitting;
  return (
    <Button
      {...props}
      type="submit"
      disabled={pending || props.disabled}
      aria-busy={pending || undefined}
      className={cn('min-h-11', props.className)}
    >
      {startIcon}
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
  children?: ReactNode;
}) {
  return (
    <div className="sticky bottom-0 z-10 mt-6 flex flex-row gap-2 bg-background/95 py-2 backdrop-blur">
      <AdminSubmitButton submitting={submitting}>{children ?? 'ذخیره'}</AdminSubmitButton>
      {onCancel ? (
        <Button
          type="button"
          variant="outline"
          disabled={submitting}
          onClick={onCancel}
          className="min-h-11"
        >
          {dirty ? `${cancelLabel} (تغییرات ذخیره‌نشده)` : cancelLabel}
        </Button>
      ) : null}
    </div>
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
  description: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
  destructive?: boolean;
}) {
  const titleId = useId();
  const descriptionId = `${titleId}-description`;
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onCancel()}>
      <DialogOverlay />
      <DialogContent
        className="max-w-sm"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
      >
        <DialogTitle id={titleId}>{title}</DialogTitle>
        <DialogDescription id={descriptionId} className="mt-2">
          {description}
        </DialogDescription>
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" onClick={onCancel} className="min-h-11">
            {cancelLabel}
          </Button>
          <Button
            type="button"
            variant={destructive ? 'destructive' : 'default'}
            onClick={onConfirm}
            className="min-h-11"
          >
            {confirmLabel}
          </Button>
        </div>
      </DialogContent>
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
  children: ReactNode;
}) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (open) headingRef.current?.focus();
  }, [open]);

  return (
    <Drawer open={open} onOpenChange={(next) => !next && onClose()}>
      <DrawerOverlay />
      <DrawerContent className="inset-y-0 end-0 top-0 bottom-0 left-auto h-full max-h-none max-w-[480px] translate-y-0 rounded-none p-5">
        <div className="flex items-center justify-between gap-2">
          <DrawerTitle ref={headingRef} tabIndex={-1}>
            {title}
          </DrawerTitle>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label="بستن"
            className="size-11"
          >
            <X aria-hidden="true" />
          </Button>
        </div>
        <div className="mt-4 space-y-4">{children}</div>
      </DrawerContent>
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
