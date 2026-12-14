'use client';

import { Button } from '@/components/ui/button';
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
    <main className="mx-auto flex min-h-[60vh] w-full max-w-screen-sm flex-col items-center justify-center gap-4 px-4 py-12 text-center md:py-24">
      <h1 className="text-xl font-extrabold sm:text-2xl">نمایش جزئیات سفارش انجام نشد</h1>
      <p className="text-sm leading-7 text-muted-foreground">
        اطلاعات سفارش موقتاً در دسترس نیست. دوباره تلاش کنید یا به فهرست سفارش‌ها برگردید.
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <Button className="min-h-11" onClick={reset}>
          تلاش دوباره
        </Button>
        <Button asChild variant="outline" className="min-h-11">
          <Link href="/admin/orders">فهرست سفارش‌ها</Link>
        </Button>
      </div>
    </main>
  );
}
