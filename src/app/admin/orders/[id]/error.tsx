'use client';

import { Button, Container, Stack, Typography } from '@mui/material';
import Link from 'next/link';
import { useEffect } from 'react';

import { axiosRequest } from '@/utils/axios-request';

export default function OrderDetailError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
    void axiosRequest('/api/client-errors', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: error?.message || 'admin order detail render failed',
        stack: error?.stack,
        digest: error?.digest,
        route: typeof window !== 'undefined' ? window.location.pathname : '/admin/orders/[id]',
      }),
      keepalive: true,
    }).catch(() => {});
  }, [error]);

  return (
    <Container maxWidth="sm" sx={{ py: { xs: 5, md: 10 } }}>
      <Stack spacing={2} alignItems="center" textAlign="center">
        <Typography component="h1" variant="h5" fontWeight={800}>
          نمایش جزئیات سفارش انجام نشد
        </Typography>
        <Typography color="text.secondary">
          اطلاعات سفارش موقتاً در دسترس نیست. دوباره تلاش کنید یا به فهرست سفارش‌ها برگردید.
        </Typography>
        <Stack direction="row" spacing={1.5} flexWrap="wrap" justifyContent="center" useFlexGap>
          <Button variant="contained" onClick={reset} sx={{ minHeight: 44 }}>
            تلاش دوباره
          </Button>
          <Button component={Link} href="/admin/orders" variant="outlined" sx={{ minHeight: 44 }}>
            فهرست سفارش‌ها
          </Button>
        </Stack>
      </Stack>
    </Container>
  );
}
