import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

type PadiraPublicShellProps = {
  children: ReactNode;
  header?: ReactNode;
  footer?: ReactNode;
  id?: string;
  className?: string;
};

/**
 * Shared public boundary for the Padira storefront.
 *
 * The route group still owns the data and providers; this component only owns
 * the semantic landmark, skip link and the shadcn surface contract. Keeping
 * those concerns here makes the public shell easy to migrate without touching
 * cart, auth or product loader interfaces.
 */
export function PadiraPublicShell({
  children,
  header,
  footer,
  id = 'main-content',
  className,
}: PadiraPublicShellProps) {
  return (
    <div
      data-ui="padira-shadcn"
      className={cn('min-h-screen bg-background text-foreground', className)}
    >
      <a
        href={`#${id}`}
        className="sr-only fixed start-3 top-3 z-[100] rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-md focus:not-sr-only focus:outline-none focus:ring-2 focus:ring-ring"
      >
        پرش به محتوای اصلی
      </a>
      {header}
      <main id={id} className="min-w-0 outline-none">
        {children}
      </main>
      {footer}
    </div>
  );
}
