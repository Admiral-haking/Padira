'use client';

import { Button, Chip, Checkbox, Stack, TableCell, TableRow, Typography } from '@mui/material';
import { VisibilityRounded } from '@mui/icons-material';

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
  return (
    <TableRow
      hover
      tabIndex={0}
      aria-label={`لاگ ${levelMeta[item.level].label}: ${item.message}`}
      sx={{
        contentVisibility: 'auto',
        containIntrinsicSize: '0 72px',
        bgcolor:
          item.level === 'error'
            ? 'rgba(var(--mui-palette-error-mainChannel) / 0.06)'
            : item.level === 'warning'
              ? 'rgba(var(--mui-palette-warning-mainChannel) / 0.06)'
              : rowIndex % 2 === 1
                ? 'action.hover'
                : undefined,
        borderInlineStart: '3px solid',
        borderInlineStartColor:
          item.level === 'error'
            ? 'error.main'
            : item.level === 'warning'
              ? 'warning.main'
              : 'transparent',
      }}
    >
      <TableCell padding="checkbox">
        <Checkbox
          checked={selected}
          onChange={(event) => onToggleSelected(event.target.checked)}
          inputProps={{ 'aria-label': `انتخاب لاگ ${item.id}` }}
        />
      </TableCell>
      <TableCell sx={{ textAlign: 'right' }}>
        <Chip
          size="small"
          label={levelMeta[item.level].label}
          color={levelMeta[item.level].color}
        />
      </TableCell>
      <TableCell sx={{ maxWidth: 420, direction: 'rtl', textAlign: 'right' }}>
        <Typography variant="body2" fontWeight={950} noWrap sx={{ color: 'text.primary' }}>
          {item.message}
        </Typography>
        {item.route ? (
          <Typography variant="caption" color="text.secondary" dir="ltr" display="block" noWrap>
            {item.method ? `${item.method} ` : ''}
            {item.route}
          </Typography>
        ) : null}
        {item.occurrenceCount && item.occurrenceCount > 1 ? (
          <Chip
            size="small"
            variant="outlined"
            label={`${item.occurrenceCount} رخداد همسان${item.openCount ? `، ${item.openCount} باز` : ''}`}
            sx={{ mt: 0.5 }}
          />
        ) : null}
      </TableCell>
      <TableCell dir="ltr" sx={{ textAlign: 'left', fontFamily: 'monospace', fontWeight: 900 }}>
        {item.source || '—'}
      </TableCell>
      <TableCell dir="ltr" sx={{ textAlign: 'left', fontFamily: 'monospace', fontSize: 12 }}>
        {item.userId || 'system'}
      </TableCell>
      <TableCell sx={{ textAlign: 'right' }}>{categoryLabels[item.category]}</TableCell>
      <ErrorLogTimestampCell
        createdAt={item.createdAt}
        showDay={rowIndex === 0 || item.createdAt.slice(0, 10) !== previousCreatedAt?.slice(0, 10)}
      />
      <TableCell>
        <Chip size="small" label={lifecycle.label} color={lifecycle.color} />
      </TableCell>
      <TableCell align="right">
        <Stack direction="row" gap={0.75} justifyContent="flex-end">
          <Button
            size="small"
            startIcon={<VisibilityRounded />}
            aria-label={`مشاهده جزئیات لاگ ${item.id}`}
            onClick={onSelect}
          >
            جزئیات
          </Button>
          {lifecycle.actionable ? (
            <Button
              size="small"
              color={item.resolvedAt ? 'warning' : 'success'}
              aria-label={item.resolvedAt ? `بازکردن لاگ ${item.id}` : `حل‌کردن لاگ ${item.id}`}
              onClick={onResolve}
            >
              {item.resolvedAt ? 'باز کردن' : 'حل شد'}
            </Button>
          ) : null}
        </Stack>
      </TableCell>
    </TableRow>
  );
}
