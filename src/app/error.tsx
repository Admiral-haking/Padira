'use client'; // Error boundaries must be Client Components

import { axiosRequest } from '@/utils/axios-request';
import { AlertTriangle } from 'lucide-react';
import Link from 'next/link';
import { useEffect } from 'react';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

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
    <main
      dir="rtl"
      className="flex min-h-[90vh] items-center justify-center bg-background px-4 py-10 text-foreground"
    >
      <Card className="w-full max-w-2xl items-center gap-0 rounded-2xl border-border p-0 text-center shadow-none">
        <CardHeader className="items-center gap-4 px-6 pb-3 pt-10 sm:px-10">
          <div className="grid size-14 place-items-center rounded-2xl bg-destructive/10 text-destructive">
            <AlertTriangle aria-hidden="true" className="size-7" />
          </div>
          <p className="text-sm font-extrabold tracking-wide text-muted-foreground">خطای ۵۰۰</p>
          <CardTitle className="text-3xl font-black sm:text-4xl">خطای داخلی</CardTitle>
          <CardDescription className="max-w-lg text-base leading-8">
            متأسفانه در حال حاضر قادر به ارائه سرویس مورد نظر نیستیم.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex w-full flex-col justify-center gap-3 px-6 pb-10 pt-5 sm:w-auto sm:flex-row sm:px-10">
          <Button asChild size="lg">
            <Link href="/store">همه محصولات</Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link href="/">برو به خانه</Link>
          </Button>
        </CardContent>
      </Card>
    </main>
  );
}
