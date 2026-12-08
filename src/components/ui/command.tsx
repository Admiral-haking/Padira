'use client';

import * as React from 'react';

import { cn } from '@/lib/utils';
import { Dialog, DialogContent } from './dialog';

function Command({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="command"
      role="application"
      className={cn(
        'flex h-full w-full flex-col overflow-hidden rounded-lg bg-card text-card-foreground',
        className,
      )}
      {...props}
    />
  );
}

function CommandDialog({ children, ...props }: React.ComponentProps<typeof Dialog>) {
  return (
    <Dialog {...props}>
      <DialogContent className="p-0">{children}</DialogContent>
    </Dialog>
  );
}

const CommandInput = React.forwardRef<HTMLInputElement, React.ComponentProps<'input'>>(
  ({ className, ...props }, ref) => (
    <input
      ref={ref}
      data-slot="command-input"
      role="combobox"
      aria-expanded="true"
      aria-controls="padira-command-list"
      className={cn(
        'h-11 w-full border-b bg-transparent px-4 text-sm outline-none placeholder:text-muted-foreground',
        className,
      )}
      {...props}
    />
  ),
);
CommandInput.displayName = 'CommandInput';

function CommandList({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      id="padira-command-list"
      data-slot="command-list"
      role="listbox"
      className={cn('max-h-72 overflow-y-auto p-1', className)}
      {...props}
    />
  );
}

function CommandEmpty({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="command-empty"
      className={cn('py-6 text-center text-sm text-muted-foreground', className)}
      {...props}
    />
  );
}

function CommandGroup({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="command-group"
      role="group"
      className={cn('overflow-hidden p-1 text-foreground', className)}
      {...props}
    />
  );
}

const CommandItem = React.forwardRef<HTMLDivElement, React.ComponentProps<'div'>>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      data-slot="command-item"
      role="option"
      aria-selected="false"
      tabIndex={0}
      className={cn(
        'flex cursor-default items-center gap-2 rounded-sm px-2 py-2 text-sm outline-none hover:bg-accent hover:text-accent-foreground focus:bg-accent',
        className,
      )}
      {...props}
    />
  ),
);
CommandItem.displayName = 'CommandItem';

export {
  Command,
  CommandDialog,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
};
