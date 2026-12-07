'use client';

import { useEffect, useMemo } from 'react';
import { useSearchParams } from 'next/navigation';

const ZARINPAL_AUTHORITY_PATTERN = /^[A-Za-z0-9_-]{6,128}$/;
const ZARINPAL_START_PAY_BASE = 'https://payment.zarinpal.com/pg/StartPay/';

/**
 * Starts ZarinPal from the customer's browser after Saraye Hamid hands the
 * payment authority to Padira. This deliberately uses a browser
 * navigation instead of an HTTP redirect so the checkout starts in the same
 * way as Padira's own cart payment flow.
 */
export default function ZarinpalRedirectPage() {
  const searchParams = useSearchParams();
  const authority = searchParams.get('authority')?.trim();
  const targetUrl = useMemo(
    () =>
      authority && ZARINPAL_AUTHORITY_PATTERN.test(authority)
        ? `${ZARINPAL_START_PAY_BASE}${encodeURIComponent(authority)}`
        : null,
    [authority],
  );

  useEffect(() => {
    if (targetUrl) {
      window.location.replace(targetUrl);
    }
  }, [targetUrl]);

  if (!targetUrl) {
    return (
      <main className="mx-auto max-w-xl px-6 py-20 text-center" dir="rtl">
        <h1 className="text-xl font-semibold">اطلاعات پرداخت نامعتبر است</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          لطفاً به سبد خرید بازگردید و دوباره تلاش کنید.
        </p>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-xl px-6 py-20 text-center" dir="rtl">
      <h1 className="text-xl font-semibold">در حال انتقال به درگاه پرداخت</h1>
      <p className="mt-3 text-sm text-muted-foreground">لطفاً چند لحظه صبر کنید.</p>
    </main>
  );
}
