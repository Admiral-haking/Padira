'use client';

import { useState } from 'react';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogOverlay, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

type OrderlyControls = {
  close: () => void;
  open: () => void;
};

type ButtonVariant =
  | 'contained'
  | 'outlined'
  | 'text'
  | 'default'
  | 'outline'
  | 'secondary'
  | 'ghost';
type ButtonSize = 'small' | 'medium' | 'large' | 'sm' | 'default' | 'lg';
type ButtonColor = 'primary' | 'secondary' | 'success' | 'warning' | 'error' | 'info' | 'inherit';

type TriggerButtonProps = {
  children?: React.ReactNode;
  variant?: ButtonVariant;
  size?: ButtonSize;
  color?: ButtonColor;
  disabled?: boolean;
  fullWidth?: boolean;
  className?: string;
  startIcon?: React.ReactNode;
  endIcon?: React.ReactNode;
  title?: string;
  'aria-label'?: string;
};

type DialogOptions = {
  maxWidth?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | false;
  fullWidth?: boolean;
  className?: string;
};

type Props = {
  buttonProps: TriggerButtonProps;
  dialogProps?: DialogOptions;
  children?: React.ReactNode | ((controls: OrderlyControls) => React.ReactNode);
  hideFinish?: boolean;
  title?: string;
  mountChildrenOnOpen?: boolean;
};

const widthClasses: Record<Exclude<DialogOptions['maxWidth'], false | undefined>, string> = {
  xs: 'max-w-md',
  sm: 'max-w-xl',
  md: 'max-w-4xl',
  lg: 'max-w-6xl',
  xl: 'max-w-7xl',
};

function getButtonVariant(variant: ButtonVariant | undefined, color: ButtonColor | undefined) {
  if (color === 'error') return 'destructive' as const;
  if (color === 'warning') return 'secondary' as const;
  if (color === 'secondary') return 'secondary' as const;
  if (variant === 'outlined' || variant === 'outline') return 'outline' as const;
  if (variant === 'text' || variant === 'ghost') return 'ghost' as const;
  if (variant === 'secondary') return 'secondary' as const;
  return 'default' as const;
}

function getButtonSize(size: ButtonSize | undefined) {
  if (size === 'small' || size === 'sm') return 'sm' as const;
  if (size === 'large' || size === 'lg') return 'lg' as const;
  return 'default' as const;
}

export default function Orderly({
  buttonProps,
  dialogProps = {},
  children,
  hideFinish = false,
  title,
  mountChildrenOnOpen = false,
}: Props) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const openDialog = () => setOpen(true);
  const renderedChildren =
    typeof children === 'function' ? children({ close, open: openDialog }) : children;
  const maxWidth = dialogProps.maxWidth ?? 'lg';
  const widthClass = maxWidth === false ? 'max-w-none' : widthClasses[maxWidth];
  const triggerColorClass =
    buttonProps.color === 'warning' && buttonProps.variant === 'contained'
      ? 'bg-amber-600 text-white hover:bg-amber-700'
      : buttonProps.color === 'success' && buttonProps.variant === 'contained'
        ? 'bg-emerald-700 text-white hover:bg-emerald-800'
        : buttonProps.color === 'info' && buttonProps.variant === 'contained'
          ? 'bg-sky-700 text-white hover:bg-sky-800'
          : '';

  return (
    <>
      <Button
        type="button"
        variant={getButtonVariant(buttonProps.variant, buttonProps.color)}
        size={getButtonSize(buttonProps.size)}
        disabled={buttonProps.disabled}
        className={cn(buttonProps.fullWidth && 'w-full', triggerColorClass, buttonProps.className)}
        title={buttonProps.title}
        aria-label={buttonProps['aria-label']}
        onClick={openDialog}
      >
        {buttonProps.startIcon}
        {buttonProps.children}
        {buttonProps.endIcon}
      </Button>

      <Dialog
        open={open}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) close();
        }}
      >
        <DialogOverlay className="z-40 bg-neutral-950/40 backdrop-blur-md" />
        <DialogContent
          aria-labelledby="orderly-dialog-title"
          className={cn(
            'z-50 flex max-h-[calc(100dvh-16px)] w-[calc(100vw-16px)] flex-col overflow-hidden rounded-2xl border-border p-0 shadow-[0_28px_80px_rgba(16,16,16,.24)]',
            widthClass,
            dialogProps.fullWidth === false && 'w-auto',
            dialogProps.className,
          )}
        >
          <header className="shrink-0 border-b bg-gradient-to-b from-primary/10 to-transparent px-4 py-3 sm:px-6">
            <div className="flex items-center gap-3">
              <span className="flex size-8 shrink-0 items-center justify-center text-primary">
                {buttonProps.startIcon || buttonProps.endIcon}
              </span>
              <DialogTitle id="orderly-dialog-title" className="min-w-0 flex-1 text-lg">
                {title || buttonProps.children}
              </DialogTitle>
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={close}
                aria-label="بستن"
                className="size-10 shrink-0 bg-background/80"
              >
                <X aria-hidden="true" />
              </Button>
            </div>
          </header>

          <div className="min-h-0 flex-1 overflow-y-auto bg-background px-3 sm:px-6">
            <div className="mx-auto w-full py-4">
              {mountChildrenOnOpen ? open && renderedChildren : renderedChildren}
            </div>
          </div>

          {!hideFinish ? (
            <footer className="flex shrink-0 justify-end border-t bg-background px-4 py-3 sm:px-6">
              <Button type="button" variant="ghost" size="sm" onClick={close}>
                بازگشت
              </Button>
            </footer>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}
