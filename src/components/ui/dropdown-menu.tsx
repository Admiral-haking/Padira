'use client';

import * as React from 'react';

import { cn } from '@/lib/utils';

type MenuContextValue = { open: boolean; setOpen: (open: boolean) => void };
const MenuContext = React.createContext<MenuContextValue | null>(null);
const useMenu = () => {
  const context = React.useContext(MenuContext);
  if (!context) throw new Error('Dropdown primitives must be used inside DropdownMenu');
  return context;
};

function DropdownMenu({
  open: controlledOpen,
  defaultOpen = false,
  onOpenChange,
  children,
}: {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  children?: React.ReactNode;
}) {
  const [uncontrolledOpen, setUncontrolledOpen] = React.useState(defaultOpen);
  const open = controlledOpen ?? uncontrolledOpen;
  const setOpen = (next: boolean) => {
    if (controlledOpen === undefined) setUncontrolledOpen(next);
    onOpenChange?.(next);
  };
  return (
    <MenuContext.Provider value={{ open, setOpen }}>
      <div className="relative inline-block">{children}</div>
    </MenuContext.Provider>
  );
}

function DropdownMenuTrigger({ onClick, ...props }: React.ComponentProps<'button'>) {
  const { open, setOpen } = useMenu();
  return (
    <button
      type="button"
      aria-haspopup="menu"
      aria-expanded={open}
      {...props}
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented) setOpen(!open);
      }}
    />
  );
}

function DropdownMenuContent({
  className,
  align = 'end',
  ...props
}: React.ComponentProps<'div'> & { align?: 'start' | 'center' | 'end' }) {
  const { open } = useMenu();
  if (!open) return null;
  return (
    <div
      role="menu"
      data-slot="dropdown-menu-content"
      className={cn(
        'absolute z-50 mt-2 min-w-40 rounded-lg border bg-card p-1 text-card-foreground shadow-md',
        align === 'start' ? 'start-0' : align === 'center' ? 'start-1/2 -translate-x-1/2' : 'end-0',
        className,
      )}
      {...props}
    />
  );
}

function DropdownMenuItem({ className, onClick, ...props }: React.ComponentProps<'button'>) {
  const { setOpen } = useMenu();
  return (
    <button
      type="button"
      role="menuitem"
      className={cn(
        'flex w-full items-center rounded-md px-3 py-2 text-sm outline-none hover:bg-accent hover:text-accent-foreground focus:bg-accent',
        className,
      )}
      {...props}
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented) setOpen(false);
      }}
    />
  );
}

function DropdownMenuSeparator({ className, ...props }: React.ComponentProps<'div'>) {
  return <div role="separator" className={cn('-mx-1 my-1 h-px bg-border', className)} {...props} />;
}

export {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
};
