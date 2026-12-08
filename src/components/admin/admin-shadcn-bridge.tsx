import type { HTMLAttributes, ReactNode } from 'react';

import { cn } from '@/lib/utils';

/** Shared admin visual vocabulary for pages that have moved to shadcn/ui. */
export const adminShadcnClasses = {
  root: 'padira-shadcn min-h-full bg-background text-foreground',
  page: 'mx-auto w-full max-w-[1440px] px-3 py-5 sm:px-4 md:px-6',
  card: 'border-border bg-card text-card-foreground shadow-none',
  cardHeader: 'border-b border-border bg-card px-4 py-3 md:px-5',
  table: 'w-full text-sm [&_th]:text-muted-foreground [&_th]:font-bold',
  form: 'space-y-4',
  status: 'rounded-md border px-2 py-1 text-xs font-semibold',
  overlay: 'border-border bg-card text-card-foreground shadow-xl',
} as const;

export function adminClasses(...values: Array<string | false | null | undefined>) {
  return cn(...values);
}

export interface AdminShadcnBridgeProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
}

export function AdminShadcnBridge({ children, className, ...props }: AdminShadcnBridgeProps) {
  return (
    <div
      {...props}
      data-ui="admin-shadcn"
      dir="rtl"
      className={cn(adminShadcnClasses.root, className)}
    >
      {children}
    </div>
  );
}
