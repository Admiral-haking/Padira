'use client'; // Error boundaries must be Client Components

import { axiosRequest } from '@/utils/axios-request';
import { Button, Container, Stack, Typography } from '@mui/material';
import Link from 'next/link';
import { useEffect } from 'react';

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
    // Report the crash to the in-house error-log store (admin dashboard reads it),
    // so client-side failures are visible instead of dying in the user's console.
    // Best-effort and never throws — a failed report must not mask the original error.
    try {
      void axiosRequest('/api/client-errors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: error?.message,
          stack: error?.stack,
          digest: error?.digest,
          route: typeof window !== 'undefined' ? window.location.pathname : undefined,
        }),
        keepalive: true,
      }).catch(() => {});
    } catch {
      // ignore
    }
  }, [error]);

  return (
    <>
      <Container maxWidth="lg">
        <Stack
          alignItems="center"
          justifyContent="center"
          sx={{
            width: '100%',
            height: '90vh',
          }}
          gap={2}
        >
          <Typography children="500" variant="h1" />
          <Typography children="خطای داخلی" fontSize={38} />
          <Typography
            children="متأسفانه در حال حاضر قادر به ارائه سرویس مورد نظر نیستیم."
            fontSize={24}
          />

          <Stack direction="row" gap={2} alignItems="center" justifyContent="center">
            <Button variant="contained" color="secondary" LinkComponent={Link} href="/store">
              همه محصولات
            </Button>
            <Button LinkComponent={Link} href="/">
              برو به خانه
            </Button>
          </Stack>
        </Stack>
      </Container>
    </>
  );
}
