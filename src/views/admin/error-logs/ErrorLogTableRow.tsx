'use client';

import { Eye, RotateCw } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { TableCell, TableRow } from '@/components/ui/table';
import type { ErrorLogItem } from './error-logs-types';
import { categoryLabels, levelMeta, logLifecycleMeta } from './error-logs-helpers';
import { ErrorLogTimestampCell } from './error-log-timestamp-cell';

type Props = {
  item: ErrorLogItem;
  rowIndex: number;
  previousCreatedAt?: string;
  selected: boolean;
  onToggleSelected: (checked: boolean) => void;
  onSelect: () => void;
  onResolve: () => void;
};

const LEVEL_STYLES = {
  error: 'border-destructive/30 bg-destructive/5 text-destructive',
  warning: 'border-amber-200 bg-amber-50 text-amber-950',
  info: 'border-sky-200 bg-sky-50 text-sky-900',
  success: 'border-emerald-200 bg-emerald-50 text-emerald-900',
  debug: 'border-border bg-muted text-muted-foreground',
} as const;

export function ErrorLogTableRow({
  item,
  rowIndex,
  previousCreatedAt,
  selected,
  onToggleSelected,
  onSelect,
  onResolve,
}: Props) {
  const lifecycle = logLifecycleMeta(item);
  const level = levelMeta[item.level];

  return (
    <TableRow
      tabIndex={0}
      aria-label={'لاگ ' + level.label + ': ' + item.message}
      className={[
        item.level === 'error'
          ? 'border-s-[3px] border-s-destructive bg-destructive/[0.035]'
          : item.level === 'warning'
            ? 'border-s-[3px] border-s-amber-500 bg-amber-50/40'
            : rowIndex % 2 === 1
              ? 'bg-muted/20'
              : '',
      ].join(' ')}
      style={{ contentVisibility: 'auto', containIntrinsicSize: '0 72px' }}
    >
      <TableCell className="w-10">
        <Checkbox
          checked={selected}
          onChange={(event) => onToggleSelected(event.target.checked)}
          aria-label={'انتخاب لاگ ' + item.id}
        />
      </TableCell>
      <TableCell>
        <Badge variant="outline" className={LEVEL_STYLES[item.level]}>
          {level.label}
        </Badge>
      </TableCell>
      <TableCell className="max-w-[420px]">
        <p className="truncate font-semibold">{item.message}</p>
        {item.route ? (
          <p dir="ltr" className="truncate text-xs text-muted-foreground">
            {item.method ? item.method + ' ' : ''}
            {item.route}
          </p>
        ) : null}
        {item.occurrenceCount && item.occurrenceCount > 1 ? (
          <Badge variant="outline" className="mt-1">
            {item.occurrenceCount} رخداد همسان
            {item.openCount ? '، ' + item.openCount + ' باز' : ''}
          </Badge>
        ) : null}
      </TableCell>
      <TableCell className="max-w-40">
        <code dir="ltr" className="block truncate text-xs">{item.source || '—'}</code>
      </TableCell>
      <TableCell className="max-w-36">
        <code dir="ltr" className="block truncate text-xs">{item.userId || 'system'}</code>
      </TableCell>
      <TableCell>{categoryLabels[item.category]}</TableCell>
      <ErrorLogTimestampCell
        createdAt={item.createdAt}
        showDay={rowIndex === 0 || item.createdAt.slice(0, 10) !== previousCreatedAt?.slice(0, 10)}
      />
      <TableCell>
        <Badge
          variant="outline"
          className={
            lifecycle.color === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : lifecycle.color === 'warning'
                ? 'border-amber-200 bg-amber-50 text-amber-950'
                : 'border-sky-200 bg-sky-50 text-sky-900'
          }
        >
          {lifecycle.label}
        </Badge>
      </TableCell>
      <TableCell className="text-end">
        <div className="flex items-center justify-end gap-1">
          <Button
            type="button"
            size="sm"
            variant="ghost"
            aria-label={'مشاهده جزئیات لاگ ' + item.id}
            onClick={onSelect}
          >
            <Eye aria-hidden="true" />
            جزئیات
          </Button>
          {lifecycle.actionable ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              aria-label={item.resolvedAt ? 'بازکردن لاگ ' + item.id : 'حل‌کردن لاگ ' + item.id}
              onClick={onResolve}
            >
              {item.resolvedAt ? <RotateCw aria-hidden="true" /> : null}
              {item.resolvedAt ? 'باز کردن' : 'حل شد'}
            </Button>
          ) : null}
        </div>
      </TableCell>
    </TableRow>
  );
}
