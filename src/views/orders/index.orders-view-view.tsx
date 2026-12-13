'use client';
import Link from 'next/link';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { formatPrice } from './orders-helpers';
import LoadingState from './components/LoadingState';
import EmptyState from './components/EmptyState';
import PrintableInvoice from './components/PrintableInvoice';
import OrderCard from './components/OrderCard';
import ContextHelpButton from '@/components/help/context-help-button';

import type { useOrdersViewController } from './index.orders-view-controller';

type Model = ReturnType<typeof useOrdersViewController>;

export function renderOrdersView(model: Model) {
  const {
    status,
    openLogin,
    invoiceToPrint,
    copiedOrderId,
    printRef,
    downloadInvoice,
    copyAddress,
    itemsCount,
    siteInfo,
    error,
    ordersLoading,
    reloadOrders,
    sortedOrders,
    summary,
    isAuthenticating,
    friendlyName,
    reorderOrder,
  } = model;
  if (!isAuthenticating && status === 'unauthenticated') {
    return (
      <main dir="rtl" className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-6 lg:py-12">
        <Card className="shadow-none">
          <CardContent className="flex flex-col items-center gap-4 px-5 py-8 text-center sm:px-8">
            <div className="flex items-center justify-center gap-2">
              <h1 className="text-xl font-black sm:text-2xl">
                برای مشاهده سفارش‌ها وارد حساب کاربری شوید
              </h1>
            <ContextHelpButton label="ورود برای مشاهده سفارش‌ها" />
            </div>
            <p className="max-w-2xl text-sm leading-7 text-muted-foreground">
              وضعیت سفارش‌ها، رسید پرداخت و جزئیات ارسال فقط برای کاربران واردشده قابل مشاهده است.
            </p>
            <Button onClick={() => openLogin()} size="lg" className="px-6">
              ورود به حساب کاربری
            </Button>
          </CardContent>
        </Card>
      </main>
    );
  }

  return (
    <main dir="rtl" className="py-6">
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden opacity-0">
        <div ref={printRef} dir="rtl">
          <PrintableInvoice order={invoiceToPrint} siteInfo={siteInfo} />
        </div>
      </div>
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <header className="mb-5 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-black sm:text-2xl">سفارش‌های {friendlyName}</h1>
              <ContextHelpButton label="پیگیری سفارش‌ها" />
            </div>
            <p className="text-sm text-muted-foreground">وضعیت ارسال و جزئیات خریدها را اینجا ببینید.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {!!itemsCount ? (
              <Button asChild variant="secondary">
                <Link href="/cart">مشاهده سبد خرید</Link>
              </Button>
            ) : null}
            <Button asChild variant="outline">
              <Link href="/store">فروشگاه</Link>
            </Button>
          </div>
        </header>

        <section aria-label="خلاصه سفارش‌ها" className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            ['همه سفارش‌ها', `${summary.all}`],
            ['پرداخت‌شده', `${summary.paid}`],
            ['در انتظار', `${summary.pending}`],
            ['مجموع خرید', formatPrice(summary.spent)],
          ].map(([label, value]) => (
            <Card key={label} className="gap-2 py-4 shadow-none">
              <CardContent className="space-y-1 px-4">
                <p className="text-xs text-muted-foreground">{label}</p>
                <p className="text-base font-black tabular-nums sm:text-lg">{value}</p>
              </CardContent>
            </Card>
          ))}
        </section>

        {error ? (
          <Alert className="mb-5 border-destructive/30 bg-destructive/5 text-destructive">
            <AlertTitle>بارگذاری سفارش‌ها ناموفق بود</AlertTitle>
            <AlertDescription className="flex flex-wrap items-center justify-between gap-3 text-foreground">
              <span>لطفاً اتصال را بررسی کنید و دوباره تلاش کنید.</span>
              <Button type="button" size="sm" variant="outline" onClick={() => void reloadOrders()}>
                تلاش دوباره
              </Button>
            </AlertDescription>
          </Alert>
        ) : null}

        {ordersLoading || isAuthenticating ? (
          <LoadingState />
        ) : sortedOrders.length === 0 ? (
          <EmptyState />
        ) : (
          <section aria-label="فهرست سفارش‌ها" className="space-y-3">
            {sortedOrders.map((order) => (
              <OrderCard
                key={order._id || order.number}
                order={order}
                copiedOrderId={copiedOrderId}
                onCopyAddress={copyAddress}
                onDownloadInvoice={downloadInvoice}
                onReorder={reorderOrder}
              />
            ))}
          </section>
        )}
      </div>
    </main>
  );
}
