'use client';

import { Stack, Typography } from '@mui/material';

/**
 * Label/value line shared by the seller-profile cards.
 *
 * It lives in its own module so `seller-profile.tsx` and
 * `seller-profile-extra.tsx` can both use it without importing each other.
 */
export function InfoRow({ label, value }: { label: string; value?: string | number | null }) {
  if (value == null || value === '') return null;
  return (
    <Stack direction="row" gap={1} alignItems="flex-start" sx={{ py: 0.75 }}>
      <Typography variant="caption" color="text.secondary" sx={{ minWidth: 140, flexShrink: 0 }}>
        {label}
      </Typography>
      <Typography variant="body2" fontWeight={500}>
        {String(value)}
      </Typography>
    </Stack>
  );
}
