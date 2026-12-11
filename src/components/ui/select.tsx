'use client';

import * as React from 'react';

import { cn } from '@/lib/utils';

type SelectContextValue = {
  value?: string;
  setValue: (value: string) => void;
  open: boolean;
  setOpen: (open: boolean) => void;
  contentId: string;
};
const SelectContext = React.createContext<SelectContextValue | null>(null);

function Select({
  value,
  defaultValue,
  onValueChange,
  className,
  children,
}: {
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  className?: string;
  children?: React.ReactNode;
}) {
  const [uncontrolledValue, setUncontrolledValue] = React.useState(defaultValue);
  const [open, setOpen] = React.useState(false);
  const contentId = React.useId();
  const current = value ?? uncontrolledValue;
  const setValue = (next: string) => {
    if (value === undefined) setUncontrolledValue(next);
    onValueChange?.(next);
  };

  React.useEffect(() => {
    if (!open) return undefined;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open]);

  return (
    <SelectContext.Provider value={{ value: current, setValue, open, setOpen, contentId }}>
      <div className={cn('relative inline-block', className)}>{children}</div>
    </SelectContext.Provider>
  );
}

const SelectTrigger = React.forwardRef<HTMLButtonElement, React.ComponentProps<'button'>>(
  ({ className, children, onClick, ...props }, ref) => {
    const context = React.useContext(SelectContext);
    return (
      <button
        ref={ref}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-controls={context?.contentId}
        aria-expanded={context?.open ?? false}
        data-slot="select-trigger"
        className={cn(
          'flex h-11 w-full items-center justify-between rounded-md border bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/30',
          className,
        )}
        {...props}
        onClick={(event) => {
          onClick?.(event);
          if (!event.defaultPrevented) context?.setOpen(!context.open);
        }}
      >
        {children}
        <span aria-hidden className="ms-2 text-muted-foreground">
          {context?.open ? '⌃' : '⌄'}
        </span>
      </button>
    );
  },
);
SelectTrigger.displayName = 'SelectTrigger';

function SelectValue({
  placeholder,
  children,
}: {
  placeholder?: string;
  children?: React.ReactNode;
}) {
  const context = React.useContext(SelectContext);
  return <span data-slot="select-value">{children ?? context?.value ?? placeholder}</span>;
}

function SelectContent({
  className,
  children,
  side = 'bottom',
  ...props
}: React.ComponentProps<'div'> & { side?: 'top' | 'bottom' }) {
  const context = React.useContext(SelectContext);
  if (!context?.open) return null;
  return (
    <div
      role="listbox"
      id={context.contentId}
      data-slot="select-content"
      className={cn(
        'absolute z-50 max-h-60 min-w-full overflow-auto rounded-md border bg-card p-1 shadow-md',
        side === 'top' ? 'bottom-full mb-1' : 'top-full mt-1',
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

const SelectItem = React.forwardRef<
  HTMLButtonElement,
  React.ComponentProps<'button'> & { value: string }
>(({ className, value, onClick, ...props }, ref) => {
  const context = React.useContext(SelectContext);
  return (
    <button
      ref={ref}
      type="button"
      role="option"
      aria-selected={context?.value === value}
      data-slot="select-item"
      className={cn(
        'flex w-full items-center rounded-sm px-3 py-2 text-sm hover:bg-accent hover:text-accent-foreground',
        className,
      )}
      {...props}
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented) {
          context?.setValue(value);
          context?.setOpen(false);
        }
      }}
    />
  );
});
SelectItem.displayName = 'SelectItem';

export { Select, SelectTrigger, SelectValue, SelectContent, SelectItem };
