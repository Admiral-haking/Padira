'use client';

import type { ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { faNumber } from './admin-tokens';
import { adminShadcnClasses } from './admin-shadcn-bridge';

export interface AdminBulkBarProps {
  count: number;
  noun: string;
  onClear: () => void;
  children: ReactNode;
}

export function AdminBulkBar({ count, noun, onClear, children }: AdminBulkBarProps) {
  if (count === 0) return null;
  return (
    <div
      className={cn(
        adminShadcnClasses.card,
        'sticky top-0 z-10 flex min-w-0 flex-col gap-2 rounded-xl border bg-card p-3 md:top-2 sm:flex-row sm:items-center sm:justify-between',
      )}
    >
      <p className="text-sm font-bold">
        {faNumber(count)} {noun} انتخاب شده
      </p>
      <div className="flex min-w-0 flex-1 flex-wrap gap-2 sm:justify-end [&>button]:max-w-full [&>button]:sm:whitespace-nowrap">
        {children}
        <Button type="button" size="sm" variant="ghost" onClick={onClear}>
          لغو انتخاب
        </Button>
      </div>
    </div>
  );
}

export interface AdminFilterPanelProps {
  children: ReactNode;
  onApply?: () => void;
  onClear?: () => void;
  applyLabel?: string;
  clearLabel?: string;
  extras?: ReactNode;
  activeCount?: number;
}

export function AdminFilterPanel({
  children,
  onApply,
  onClear,
  applyLabel = 'اعمال فیلترها',
  clearLabel = 'پاک کردن',
  extras,
  activeCount,
}: AdminFilterPanelProps) {
  return (
    <div
      data-ui="admin-filter-panel"
      className={cn(adminShadcnClasses.card, 'min-w-0 rounded-xl border p-3 md:p-4')}
    >
      <div className="space-y-4">
        <div className="grid min-w-0 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(200px,1fr))]">
          {children}
        </div>
        <div className="flex flex-col flex-wrap gap-2 border-t pt-3 sm:flex-row sm:items-center">
          {onApply ? <Button onClick={onApply}>{applyLabel}</Button> : null}
          {onClear ? (
            <Button variant="outline" onClick={onClear}>
              {clearLabel}
            </Button>
          ) : null}
          {activeCount ? (
            <span className="self-center text-xs text-muted-foreground">
              {faNumber(activeCount)} فیلتر فعال
            </span>
          ) : null}
          <div className="flex-1" />
          {extras ? <div className="flex flex-wrap gap-2">{extras}</div> : null}
        </div>
      </div>
    </div>
  );
}
