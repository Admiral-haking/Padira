import type { ReactNode } from 'react';

import { Alert } from '@/components/ui/alert';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

export type DashboardPanelState = 'ready' | 'loading' | 'error' | 'empty';

type DashboardPanelProps = {
  title: string;
  description?: string;
  action?: ReactNode;
  state?: DashboardPanelState;
  emptyMessage?: string;
  errorMessage?: string;
  children?: ReactNode;
};

/** Shared dashboard surface: one header rhythm and explicit data states. */
export default function DashboardPanel({
  title,
  description,
  action,
  state = 'ready',
  emptyMessage = 'داده‌ای برای نمایش وجود ندارد.',
  errorMessage = 'بارگذاری این بخش ناموفق بود.',
  children,
}: DashboardPanelProps) {
  return (
    <Card
      data-ui="dashboard-panel"
      aria-busy={state === 'loading' || undefined}
      className="min-w-0 gap-0 overflow-hidden border-border bg-card p-0 text-card-foreground shadow-none"
    >
      <CardHeader className="flex flex-row items-center justify-between gap-3 border-b border-border px-4 py-3 md:px-5">
        <div className="min-w-0">
          <h2 className="text-[0.906rem] font-extrabold leading-6">{title}</h2>
          {description ? (
            <p className="mt-0.5 text-xs leading-6 text-muted-foreground">{description}</p>
          ) : null}
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </CardHeader>
      <CardContent className="p-4 md:p-5">
        {state === 'loading' ? (
          <div className="space-y-2" aria-label="در حال بارگذاری" role="status">
            <Skeleton className="h-5 w-[38%]" />
            <Skeleton className="h-11 w-full" />
            <Skeleton className="h-5 w-[72%]" />
          </div>
        ) : state === 'error' ? (
          <Alert className="border-destructive/40 text-destructive" role="alert">
            {errorMessage}
          </Alert>
        ) : state === 'empty' ? (
          <p className="py-2 text-center text-sm text-muted-foreground" role="status">
            {emptyMessage}
          </p>
        ) : (
          children
        )}
      </CardContent>
    </Card>
  );
}
