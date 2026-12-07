'use client';

import { useEffect } from 'react';

const PADIRA_VERIFY_URL = '/payments/verify';

/**
 * ZarinPal's merchant callback host is Padira. Forward the callback from
 * the customer's browser to the Padira payment page, preserving every gateway
 * query parameter.
 */
export default function PadiraPaymentVerifyRedirectPage() {
  useEffect(() => {
    window.location.replace(`${PADIRA_VERIFY_URL}${window.location.search}`);
  }, []);

  return (
    <main className="mx-auto max-w-xl px-6 py-20 text-center" dir="rtl">
      <h1 className="text-xl font-semibold">در حال تکمیل پرداخت</h1>
      <p className="mt-3 text-sm text-muted-foreground">لطفاً چند لحظه صبر کنید.</p>
    </main>
  );
}
