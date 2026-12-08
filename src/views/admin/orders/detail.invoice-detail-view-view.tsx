'use client';

import Link from 'next/link';
import {
  ArrowRight,
  Clock3,
  Copy,
  CreditCard,
  MapPin,
  Percent,
  Pencil,
  Phone,
  Printer,
  User,
  Truck,
} from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import CopyableOrderValue, { copyOrderValue } from '@/components/admin/copyable-order-value';
import AuditHistory from '@/components/admin/audit-history';
import ReceiptToPrint from './components/ReceiptToPrint';
import TapinShipmentCard from './components/TapinShipmentCard';
import EditOrderDetailsDialog from './components/EditOrderDetailsDialog';
import InvoicePaymentCard from './components/InvoicePaymentCard';
import { InvoiceTotalsCard } from './components/InvoiceTotalsCard';
import InvoiceLinesTable from './components/InvoiceLinesTable';
import SnappPayUpdateDialog, {
  type SnappPayUpdatePayload,
  type SnappPayUpdateSummary,
} from './components/SnappPayUpdateDialog';
import ProgressUpdateForm from './components/ProgressUpdateForm';
import StatusChip from './components/StatusChip';
import StatusUpdateForm from './components/StatusUpdateForm';
import { InvoiceDetailState } from './components/InvoiceDetailState';
import { formatToman, INVOICE_STATUSES, PROGRESS_LABELS, STATUS_LABELS } from './constants';
import {
  cancelSnappPayInvoiceAction,
  updateSnappPayInvoiceAction,
} from '@/app/admin/orders/[id]/actions';
import { resolveSnappPayMutationError } from './snapp-pay-error-messages';
import { buildSnappPayDetailModel } from './snapp-pay-detail-model';
import { buildInvoiceDetailDisplayModel } from './invoice-detail-display-model';
import type { useInvoiceDetailViewController } from './detail.invoice-detail-view-controller';
import type { FetchError } from './detail-helpers';

type Model = ReturnType<typeof useInvoiceDetailViewController>;

export function renderInvoiceDetailView(model: Model) {
  const {
    invoiceId,
    error,
    isLoading,
    mutate,
    invoice,
    presence,
    currentStatus,
    setCurrentStatus,
    isSnappPayPending,
    startSnappPayTransition,
    isSnappPayUpdateDialogOpen,
    setSnappPayUpdateDialogOpen,
    editOpen,
    setEditOpen,
    printRef,
    handlePrint,
  } = model;

  if (isLoading) {
    return <InvoiceDetailState loading />;
  }

  if (error) {
    const message = error instanceof Error ? error.message : 'خطا در دریافت سفارش';
    const isNotFound = (error as FetchError).status === 404;
    return <InvoiceDetailState error={message} notFound={isNotFound} />;
  }

  if (!invoice) {
    return <InvoiceDetailState />;
  }

  const {
    statusValue,
    reachedStatuses,
    progressView,
    freezeDeadlineLabel,
    isFrozen,
    createdDate,
    updatedDate,
    customerName,
    shippingPaymentLabel,
    shippingCostLabel,
  } = buildInvoiceDetailDisplayModel(invoice, currentStatus);

  const handleCopyShippingText = () => {
    import('@/orders/utils/shippingText')
      .then(({ copyShippingText }) =>
        copyShippingText({
          customerName,
          customerPhone: invoice.addressSnapshot?.phone,
          postalCode: invoice.addressSnapshot?.postalCode,
          state: invoice.addressSnapshot?.state,
          city: invoice.addressSnapshot?.city,
          address: invoice.addressSnapshot?.address,
          items: invoice.lines.map((line) => ({
            title: line.title,
            variantSummary: line.variantSummary,
            quantity: line.quantity ?? line.requestedQty ?? 0,
          })),
        }),
      )
      .then(() => toast.success('متن ارسال سفارش کپی شد.'))
      .catch(() => toast.error('کپی متن ارسال انجام نشد.'));
  };

  const {
    paymentMethod,
    paymentTransactionId,
    paymentToken,
    paymentStatus,
    canMutateSnappPay,
    snappPaySingleItem,
    initialSnappPayAmountToman,
    defaultExternalSourceAmountToman,
    defaultCartId,
    defaultTaxAmountToman,
    snappPayInitialPayload,
  } = buildSnappPayDetailModel(invoice);

  const handleSnappPayUpdateSubmit = (
    payload: SnappPayUpdatePayload,
    summary: SnappPayUpdateSummary,
  ) => {
    const confirmed = window.confirm(
      'آپدیت اسنپ‌پی غیرقابل بازگشت است. مبلغ نهایی جدید ' +
        formatToman(summary.amountToman) +
        ' خواهد بود. ادامه می‌دهید؟',
    );
    if (!confirmed) return;

    startSnappPayTransition(async () => {
      const result = await updateSnappPayInvoiceAction(invoice.id, payload);
      if (!result.ok) {
        toast.error(resolveSnappPayMutationError(result.reason, result.code));
        return;
      }
      toast.success('آپدیت اسنپ‌پی انجام شد.');
      setSnappPayUpdateDialogOpen(false);
      void mutate();
    });
  };

  const handleSnappPayCancel = () => {
    const confirmed = window.confirm(
      'کنسل کامل اسنپ‌پی غیرقابل بازگشت است و کل سبد برگشت می‌خورد. ادامه می‌دهید؟',
    );
    if (!confirmed) return;

    startSnappPayTransition(async () => {
      const result = await cancelSnappPayInvoiceAction(invoice.id);
      if (!result.ok) {
        toast.error(resolveSnappPayMutationError(result.reason, result.code));
        return;
      }
      toast.success('کنسل اسنپ‌پی انجام شد.');
      setCurrentStatus('canceled');
      void mutate();
    });
  };

  const shippingRows = [
    { label: 'روش ارسال', value: invoice.transportName, Icon: Truck },
    { label: 'نحوه پرداخت هزینه ارسال', value: shippingPaymentLabel, Icon: CreditCard },
    { label: 'استان', value: invoice.addressSnapshot?.state, Icon: MapPin },
    { label: 'شهر', value: invoice.addressSnapshot?.city, Icon: MapPin },
    { label: 'آدرس کامل', value: invoice.addressSnapshot?.address, Icon: MapPin },
    { label: 'کد پستی', value: invoice.addressSnapshot?.postalCode, Icon: MapPin },
    { label: 'شماره تماس', value: invoice.addressSnapshot?.phone, Icon: Phone },
    { label: 'گیرنده', value: customerName, Icon: User },
  ];

  return (
    <main className="mx-auto w-full max-w-[1440px] px-3 py-4 sm:px-4 md:py-6">
      <div className="space-y-4 md:space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 space-y-2">
            <h1 className="text-lg font-extrabold md:text-xl">
              <CopyableOrderValue label="شماره سفارش" value={invoice.number}>
                سفارش #{invoice.number}
              </CopyableOrderValue>
            </h1>
            <div className="flex flex-wrap items-center gap-2">
              <StatusChip status={statusValue} size="medium" />
              <button
                type="button"
                title="برای کپی زمان ثبت کلیک کنید"
                aria-label="کپی زمان ثبت"
                className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                onClick={() => void copyOrderValue('زمان ثبت', createdDate)}
              >
                <Clock3 className="size-3.5" aria-hidden="true" />
                {createdDate}
              </button>
            </div>
          </div>
          <Button variant="ghost" size="icon" asChild title="بازگشت به فهرست سفارش‌ها">
            <Link href="/admin/orders" aria-label="بازگشت به فهرست سفارش‌ها">
              <ArrowRight aria-hidden="true" />
            </Link>
          </Button>
        </div>

        <div className="grid gap-4 md:grid-cols-[minmax(0,2fr)_minmax(18rem,1fr)] md:gap-6">
          <div className="min-w-0 space-y-4 md:space-y-6">
            <Card className="rounded-lg">
              <CardHeader>
                <CardTitle>اقلام سفارش</CardTitle>
              </CardHeader>
              <CardContent>
                <InvoiceLinesTable lines={invoice.lines} presence={presence} />
              </CardContent>
            </Card>

            <Card className="rounded-lg">
              <CardHeader className="flex flex-row items-center justify-between gap-3 border-b pb-4">
                <CardTitle>اطلاعات ارسال</CardTitle>
                <div className="flex items-center gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    title="ویرایش مشخصات"
                    aria-label="ویرایش مشخصات"
                    onClick={() => setEditOpen(true)}
                  >
                    <Pencil className="size-4" aria-hidden="true" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    title="کپی متن ارسال"
                    aria-label="کپی متن ارسال"
                    onClick={handleCopyShippingText}
                  >
                    <Copy className="size-4" aria-hidden="true" />
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="pt-4">
                <div className="divide-y rounded-md border">
                  {shippingRows.map(({ label, value, Icon }) => (
                    <button
                      key={label}
                      type="button"
                      className="flex w-full items-center gap-3 px-3 py-2.5 text-right transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                      title="برای کپی کلیک کنید"
                      aria-label={`کپی ${label}`}
                      onClick={() => void copyOrderValue(label, value)}
                    >
                      <Icon className="size-4 shrink-0 text-primary" aria-hidden="true" />
                      <span className="min-w-0 flex-1">
                        <span className="block text-xs text-muted-foreground">{label}</span>
                        <span className="block break-words text-sm font-medium">
                          {value || '—'}
                        </span>
                      </span>
                      <Copy
                        className="size-3.5 shrink-0 text-muted-foreground"
                        aria-hidden="true"
                      />
                    </button>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="min-w-0 space-y-4 md:space-y-6">
            <Button type="button" className="w-full" onClick={() => handlePrint?.()}>
              <Printer aria-hidden="true" />
              پرینت فاکتور
            </Button>
            <TapinShipmentCard invoice={invoice} onChanged={() => void mutate()} />
            <InvoicePaymentCard
              paymentMethod={paymentMethod}
              invoicePaymentMethod={invoice.paymentMethod}
              paymentStatus={paymentStatus}
              paymentTransactionId={paymentTransactionId}
              paymentToken={paymentToken}
              canMutateSnappPay={canMutateSnappPay}
              isPending={isSnappPayPending}
              isSingleItem={snappPaySingleItem}
              onUpdate={() => setSnappPayUpdateDialogOpen(true)}
              onCancel={handleSnappPayCancel}
            />
            <InvoiceTotalsCard
              subtotal={invoice.subtotal}
              discountTotal={invoice.discountTotal}
              shippingCostLabel={shippingCostLabel}
              grandTotal={invoice.grandTotal}
            />

            <Card className="rounded-lg">
              <CardHeader>
                <div className="flex flex-wrap items-center gap-2">
                  <CardTitle>وضعیت سفارش</CardTitle>
                  <Badge variant="outline">{STATUS_LABELS[statusValue]}</Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <StatusUpdateForm
                  invoiceId={invoice.id}
                  status={statusValue}
                  disabled={isFrozen}
                  onStatusChange={(next) => {
                    setCurrentStatus(next);
                    void mutate();
                  }}
                />
                {canMutateSnappPay && !isFrozen ? (
                  <Alert className="border-warning/40 bg-warning/10 text-warning-foreground">
                    این سفارش پرداخت اسنپ‌پی نهایی‌شده دارد. تغییر وضعیت از اینجا فقط وضعیت سفارش را
                    عوض می‌کند و پولی به مشتری برنمی‌گرداند؛ برای برگشت وجه از دکمه «کنسل کامل
                    اسنپ‌پی» در بخش اطلاعات پرداخت استفاده کنید.
                  </Alert>
                ) : null}
                {isFrozen ? (
                  <Alert className="border-warning/40 bg-warning/10 text-warning-foreground">
                    {freezeDeadlineLabel
                      ? `این سفارش از ${freezeDeadlineLabel} قفل شده و امکان تغییر وضعیت یا مرحله وجود ندارد.`
                      : 'این سفارش به دلیل تکمیل فرآیند قفل شده و امکان تغییر وضعیت یا مرحله وجود ندارد.'}
                  </Alert>
                ) : null}
                <Separator />
                <div className="space-y-2">
                  <p className="text-sm font-semibold text-muted-foreground">پیشرفت وضعیت</p>
                  <div className="flex flex-wrap gap-2">
                    {INVOICE_STATUSES.map((item) => (
                      <Badge key={item} variant={reachedStatuses.has(item) ? 'default' : 'outline'}>
                        {STATUS_LABELS[item]}
                      </Badge>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="rounded-lg">
              <CardHeader>
                <div className="flex flex-wrap items-center gap-2">
                  <CardTitle>مراحل ارسال</CardTitle>
                  <Badge
                    variant={progressView?.current ? 'default' : 'outline'}
                    className={
                      progressView?.current === 'order-finished'
                        ? 'bg-success text-success-foreground'
                        : ''
                    }
                  >
                    {progressView?.current
                      ? PROGRESS_LABELS[progressView.current].title
                      : 'ثبت نشده'}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent>
                <ProgressUpdateForm
                  invoiceId={invoice.id}
                  status={statusValue}
                  progress={progressView}
                  isFrozen={isFrozen}
                  freezeDeadline={freezeDeadlineLabel}
                  onProgressChange={() => {
                    void mutate();
                  }}
                />
              </CardContent>
            </Card>

            <AuditHistory entity="order" entityId={invoice.id} title="تاریخچه تغییرات سفارش" />

            {invoice.appliedOfferCode ? (
              <Card className="rounded-lg">
                <CardContent className="space-y-3 pt-6">
                  <div className="flex items-center gap-2">
                    <Percent className="size-4 text-primary" aria-hidden="true" />
                    <h2 className="font-semibold">کد تخفیف اعمال شده</h2>
                  </div>
                  <p className="text-lg font-bold">{invoice.appliedOfferCode}</p>
                  <p className="text-sm text-muted-foreground">
                    نوع: {invoice.offerType ?? 'نامشخص'}
                  </p>
                </CardContent>
              </Card>
            ) : null}

            <Card className="rounded-lg">
              <CardContent className="space-y-1 pt-6">
                <p className="text-sm font-semibold text-muted-foreground">آخرین به‌روزرسانی</p>
                <p className="text-sm">{updatedDate}</p>
              </CardContent>
            </Card>
          </div>
        </div>

        <SnappPayUpdateDialog
          open={isSnappPayUpdateDialogOpen}
          onClose={() => setSnappPayUpdateDialogOpen(false)}
          lines={invoice.lines}
          defaultCartId={defaultCartId}
          defaultDiscountAmountToman={invoice.discountTotal ?? 0}
          defaultExternalSourceAmountToman={defaultExternalSourceAmountToman}
          defaultShippingAmountToman={invoice.shippingTotal}
          defaultTaxAmountToman={defaultTaxAmountToman}
          initialPayload={snappPayInitialPayload}
          originalAmountToman={initialSnappPayAmountToman}
          isSubmitting={isSnappPayPending}
          onSubmit={handleSnappPayUpdateSubmit}
        />

        <EditOrderDetailsDialog
          open={editOpen}
          onClose={() => {
            setEditOpen(false);
            void mutate();
          }}
          invoiceId={invoiceId}
          initial={{
            fname: invoice.addressSnapshot?.fname ?? '',
            lname: invoice.addressSnapshot?.lname ?? '',
            phone: invoice.addressSnapshot?.phone ?? '',
            state: invoice.addressSnapshot?.state ?? '',
            city: invoice.addressSnapshot?.city ?? '',
            address: invoice.addressSnapshot?.address ?? '',
            postalCode: invoice.addressSnapshot?.postalCode ?? '',
            transportName: invoice.transportName ?? '',
            shippingAmount:
              invoice.shippingPaymentMethod === 'on_delivery'
                ? invoice.shippingDeferred || invoice.shippingPrice || 0
                : invoice.shippingTotal || 0,
          }}
        />

        <div className="fixed -left-[10000px] -top-[10000px]">
          <ReceiptToPrint ref={printRef} invoice={invoice} />
        </div>
      </div>
    </main>
  );
}
