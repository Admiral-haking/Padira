import { Alert, Box, Skeleton, Stack, Typography } from '@mui/material';
import type { ReactNode } from 'react';

import { dashboardCardPadding, dashboardCardSx } from '../dashboard-tokens';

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
    <Box
      component="section"
      aria-busy={state === 'loading' || undefined}
      sx={{ ...dashboardCardSx, minWidth: 0, overflow: 'hidden' }}
    >
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        gap={1}
        alignItems={{ xs: 'stretch', sm: 'center' }}
        justifyContent="space-between"
        sx={{
          px: dashboardCardPadding,
          py: 1.5,
          borderBottom: '1px solid',
          borderColor: 'divider',
        }}
      >
        <Box sx={{ minWidth: 0 }}>
          <Typography component="h2" sx={{ fontSize: 14.5, fontWeight: 800 }}>
            {title}
          </Typography>
          {description ? (
            <Typography sx={{ mt: 0.25, fontSize: 12, color: 'text.secondary', lineHeight: 1.7 }}>
              {description}
            </Typography>
          ) : null}
        </Box>
        {action ? <Box sx={{ flexShrink: 0 }}>{action}</Box> : null}
      </Stack>
      <Box sx={{ p: dashboardCardPadding }}>
        {state === 'loading' ? (
          <Stack gap={1} aria-label="در حال بارگذاری" role="status">
            <Skeleton variant="rounded" height={20} width="38%" />
            <Skeleton variant="rounded" height={44} />
            <Skeleton variant="rounded" height={20} width="72%" />
          </Stack>
        ) : state === 'error' ? (
          <Alert severity="error" variant="outlined" role="alert">
            {errorMessage}
          </Alert>
        ) : state === 'empty' ? (
          <Typography role="status" color="text.secondary" sx={{ py: 2, textAlign: 'center' }}>
            {emptyMessage}
          </Typography>
        ) : (
          children
        )}
      </Box>
    </Box>
  );
}
