'use client';

import { CheckCircle2, CircleX, ReceiptText, Store } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import { useEffect } from 'react';

import { useCart } from '@/hooks/cart/useCart';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { clearCheckoutSession } from '@/components/cart/checkout-session';
import { PADIRA_FALLBACK_ASSETS } from '@/content/padira-demo-content';

function formatPublicPaymentCode(value?: string): string | undefined {
  if (!value) return undefined;
  const digits = value.replace(/\D/g, '');
  if (digits.length >= 5) {
    return digits.slice(-5);
  }
  if (digits.length > 0) {
    return digits.padStart(5, '0');
  }

  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) % 90_000;
  }
  return String(hash + 10_000);
}

export default function PaymentVerificationView({
  invoiceNumber,
  status,
  message,
  transactionId,
}: {
  invoiceNumber?: string;
  status: boolean;
  message?: string;
  transactionId?: string;
}) {
  const { clear } = useCart();
  const publicPaymentCode = formatPublicPaymentCode(transactionId);

  useEffect(() => {
    if (!status) return;

    localStorage.removeItem('offerX');
    clearCheckoutSession();
    clear();
  }, [status]);

  const heading = status ? 'پرداخت موفق بود' : 'پرداخت ناموفق';

  return (
    <main className="mx-auto flex min-h-[70dvh] w-full max-w-3xl items-center justify-center px-4 py-10">
      <Card className="w-full max-w-lg shadow-none">
        <CardContent className="flex flex-col items-center gap-4 p-6 text-center sm:p-8">
          <div
            className={`grid size-16 place-items-center rounded-full ${
              status ? 'bg-success/15 text-success' : 'bg-destructive/10 text-destructive'
            }`}
          >
            {status ? (
              <CheckCircle2 aria-hidden="true" className="size-10" />
            ) : (
              <CircleX aria-hidden="true" className="size-10" />
            )}
          </div>

          {status ? (
            <Image
              src={PADIRA_FALLBACK_ASSETS.materials}
              alt=""
              aria-hidden="true"
              width={360}
              height={180}
              className="h-auto max-h-36 w-full max-w-[180px] rounded-lg object-cover"
            />
          ) : null}

          <h1 className={`text-2xl font-black ${status ? 'text-success' : 'text-destructive'}`}>
            {heading}
          </h1>

          <p className="text-sm leading-7 text-muted-foreground">
            {message ||
              (status
                ? 'سفارش شما ثبت شد و در حال پردازش است.'
                : 'پرداخت تایید نشد. اگر مبلغی کسر شده باشد، نتیجه را در سفارش‌ها بررسی کنید یا با پشتیبانی تماس بگیرید.')}
          </p>

          {invoiceNumber || (status && publicPaymentCode) ? (
            <>
              <Separator className="my-1" />
              <div className="flex w-full flex-col items-center gap-2">
                {invoiceNumber ? (
                  <div className="flex flex-wrap items-center justify-center gap-2 text-sm">
                    <span className="text-muted-foreground">شماره فاکتور</span>
                    <span dir="ltr" className="rounded-md border bg-muted/40 px-2.5 py-1 font-mono font-bold">
                      {invoiceNumber}
                    </span>
                  </div>
                ) : null}
                {status && publicPaymentCode ? (
                  <div className="flex flex-wrap items-center justify-center gap-2 text-sm">
                    <span className="text-muted-foreground">کد پیگیری پرداخت</span>
                    <span dir="ltr" className="rounded-md border bg-muted/40 px-2.5 py-1 font-mono font-bold">
                      {publicPaymentCode}
                    </span>
                  </div>
                ) : null}
              </div>
            </>
          ) : null}

          <div className="mt-2 flex w-full flex-col gap-2 sm:flex-row">
            {status ? (
              <Button asChild className="flex-1">
                <Link href="/orders">
                  <ReceiptText aria-hidden="true" /> سفارش‌های من
                </Link>
              </Button>
            ) : (
              <Button asChild variant="destructive" className="flex-1">
                <Link href="/cart">بازگشت به سبد خرید</Link>
              </Button>
            )}
            <Button asChild variant="outline" className="flex-1">
              <Link href="/store">
                <Store aria-hidden="true" /> فروشگاه
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
