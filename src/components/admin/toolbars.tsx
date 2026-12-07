'use client';

import { Box, Button, Stack, Typography } from '@mui/material';
import type { ReactNode } from 'react';

import { ADMIN_GAP, adminCardSx, faNumber } from './admin-tokens';

/**
 * The bar that appears once rows are selected.
 *
 * Products, variants and orders each had their own version. The variants one was
 * sticky (right — you select rows by scrolling a long table, and a toolbar that
 * scrolls away forces a trip back up), the other two were not. All three are
 * sticky now, and all three clear the admin header by the same offset.
 */

export interface AdminBulkBarProps {
  count: number;
  /** Noun for the counter, e.g. "محصول" / "واریانت" / "سفارش". */
  noun: string;
  onClear: () => void;
  children: ReactNode;
}

export function AdminBulkBar({ count, noun, onClear, children }: AdminBulkBarProps) {
  if (count === 0) return null;
  return (
    <Stack
      direction={{ xs: 'column', sm: 'row' }}
      alignItems={{ xs: 'stretch', sm: 'center' }}
      justifyContent="space-between"
      sx={{
        ...adminCardSx,
        gap: 1,
        p: 1.25,
        position: 'sticky',
        top: { xs: 0, md: 8 },
        zIndex: 5,
        // Opaque on purpose: a translucent fill lets the rows scrolling beneath
        // the bar show through its own text.
        bgcolor: 'background.paper',
        borderColor: 'secondary.main',
      }}
    >
      <Typography variant="body2" sx={{ fontWeight: 700 }}>
        {faNumber(count)} {noun} انتخاب شده
      </Typography>
      <Stack
        direction="row"
        flexWrap="wrap"
        sx={{
          gap: 1,
          minWidth: 0,
          flex: '1 1 520px',
          justifyContent: { xs: 'stretch', sm: 'flex-end' },
          '& .MuiButton-root': {
            minHeight: 40,
            maxWidth: '100%',
            whiteSpace: { xs: 'normal', sm: 'nowrap' },
            flex: { xs: '1 1 100%', sm: '0 1 auto' },
          },
        }}
      >
        {children}
        <Button size="small" color="inherit" onClick={onClear}>
          لغو انتخاب
        </Button>
      </Stack>
    </Stack>
  );
}

export interface AdminFilterPanelProps {
  children: ReactNode;
  onApply?: () => void;
  onClear?: () => void;
  applyLabel?: string;
  clearLabel?: string;
  /** Extra controls beside apply/clear — refresh, live-sync, bulk copy. */
  extras?: ReactNode;
  activeCount?: number;
}

/**
 * A grid of filter fields with a single action row underneath.
 *
 * The tracking page laid nine filters out on a 12-column grid using
 * `md: 1.7` and `md: 1.6` sizes, so the last row never added up and the apply
 * button landed in a different place at every width. Here the fields flow in an
 * auto-fill grid with a 200px floor: the column count follows the width instead
 * of being asserted per field, and the actions always occupy their own row.
 */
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
    <Box sx={{ ...adminCardSx, p: { xs: 1.5, md: 2 }, minWidth: 0 }}>
      <Stack sx={{ gap: ADMIN_GAP, minWidth: 0 }}>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: {
              xs: '1fr',
              sm: 'repeat(auto-fill, minmax(200px, 1fr))',
            },
            gap: 1.25,
            minWidth: 0,
          }}
        >
          {children}
        </Box>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          alignItems={{ xs: 'stretch', sm: 'center' }}
          sx={{
            gap: 1,
            pt: 1.5,
            borderTop: '1px solid',
            borderColor: 'divider',
            flexWrap: 'wrap',
          }}
        >
          {onApply ? (
            <Button variant="contained" color="secondary" onClick={onApply}>
              {applyLabel}
            </Button>
          ) : null}
          {onClear ? (
            <Button variant="outlined" color="inherit" onClick={onClear}>
              {clearLabel}
            </Button>
          ) : null}
          {activeCount ? (
            <Typography variant="caption" color="text.secondary" sx={{ alignSelf: 'center' }}>
              {faNumber(activeCount)} فیلتر فعال
            </Typography>
          ) : null}
          <Box sx={{ flex: 1 }} />
          {extras ? (
            <Stack direction="row" flexWrap="wrap" sx={{ gap: 1 }}>
              {extras}
            </Stack>
          ) : null}
        </Stack>
      </Stack>
    </Box>
  );
}
