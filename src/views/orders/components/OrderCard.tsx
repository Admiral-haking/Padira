import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import type { Invoice } from '../orders-types';
import {
  formatDateTime,
  formatPrice,
  getOrderAmountLabel,
  getOrderSettlementLabel,
  getPaymentGatewayLabel,
  getShippingPaymentLabel,
  statusMeta,
} from '../orders-helpers';
import OrderProgress from './OrderProgress';
import OrderLineItems from './OrderLineItems';
import OrderFooter from './OrderFooter';

type OrderCardProps = {
  order: Invoice;
  copiedOrderId: string | null;
  onCopyAddress: (order: Invoice) => void;
  onDownloadInvoice: (order: Invoice) => void;
  onReorder: (order: Invoice) => void;
};

const statusColorClasses = {
  warning: 'border-warning/30 bg-warning/10 text-warning-foreground',
  success: 'border-success/30 bg-success/10 text-success',
  error: 'border-destructive/30 bg-destructive/5 text-destructive',
  info: 'border-primary/20 bg-primary/5 text-primary',
} as const;

export default function OrderCard({
  order,
  copiedOrderId,
  onCopyAddress,
  onDownloadInvoice,
  onReorder,
}: OrderCardProps) {
  const meta = statusMeta[order.status] ?? statusMeta.pending;
  const statusColor = statusColorClasses[meta.palette];
  const createdAt = formatDateTime(order.createdAt);
  const shippingLocation = [order.addressSnapshot?.state, order.addressSnapshot?.city]
    .filter(Boolean)
    .join('، ');
  const amountMeta = getOrderAmountLabel(order);
  const paymentInfoValue = getPaymentGatewayLabel(order.paymentMethod);

  return (
    <Card className={`relative overflow-hidden shadow-none before:absolute before:inset-y-0 before:start-0 before:w-1 before:bg-current ${statusColor}`}>
      <CardContent className="space-y-3 ps-5">
        <div className="flex justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <p className="text-xs text-muted-foreground">سفارش شماره</p>
            <p className="break-all text-base font-black">{order.number}</p>
            <p className="text-sm text-muted-foreground">{createdAt}</p>
          </div>
          <div className="flex min-w-0 flex-col items-end gap-1">
            <Badge variant="outline" className={`h-7 font-bold ${statusColor}`}>
              {meta.label}
            </Badge>
            <p className="truncate text-lg font-black">{formatPrice(order.grandTotal)}</p>
          </div>
        </div>

        <OrderProgress order={order} />

        <Accordion type="single" collapsible>
          <AccordionItem value={order._id || order.number} className="rounded-lg border px-3">
            <AccordionTrigger className="py-3 text-start hover:no-underline">
              جزئیات سفارش و {order.lines.length.toLocaleString('fa-IR')} کالا
            </AccordionTrigger>
            <AccordionContent className="space-y-3">
              <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                <p className="break-words text-sm text-muted-foreground">
                  روش ارسال: <strong className="text-foreground">{order.transportName}</strong>
                  {shippingLocation ? ` • مقصد: ${shippingLocation}` : ''}
                </p>
                {order.appliedOfferCode ? (
                  <Badge variant="outline" className="w-fit border-sky-600/20 bg-sky-600/5 text-sky-700">
                    کد تخفیف: {order.appliedOfferCode}
                  </Badge>
                ) : null}
              </div>

              <div className="grid gap-2 sm:grid-cols-2">
                <div className="space-y-1 rounded-md border bg-muted/40 p-3">
                  <p className="text-xs text-muted-foreground">پرداخت مبلغ سفارش</p>
                  <p className="text-sm font-bold">{paymentInfoValue}</p>
                </div>
                <div className="space-y-1 rounded-md border bg-muted/40 p-3">
                  <p className="text-xs text-muted-foreground">پرداخت هزینه ارسال</p>
                  <p className="text-sm font-bold">{getShippingPaymentLabel(order.shippingPaymentMethod)}</p>
                </div>
              </div>

              <OrderLineItems order={order} />

              <div className="flex flex-col justify-between gap-2 border-t pt-3 md:flex-row md:items-center">
                <p className="text-sm leading-6 text-muted-foreground">
                  جمع کالاها: {formatPrice(order.subtotal)} • تخفیف: {formatPrice(order.discountTotal)} •{' '}
                  {order.shippingPaymentMethod === 'on_delivery'
                    ? 'هزینه ارسال هنگام تحویل دریافت می‌شود'
                    : `هزینه ارسال: ${formatPrice(order.shippingPrice ?? order.shippingTotal)}`}{' '}
                  • {getOrderSettlementLabel(order)}
                </p>
                <div className="flex shrink-0 items-baseline gap-2">
                  <span className="text-sm text-muted-foreground">{amountMeta.totalLabel}:</span>
                  <span className="text-xl font-black">{formatPrice(order.grandTotal)}</span>
                  {order.shippingPaymentMethod === 'on_delivery' ? (
                    <span className="text-xs text-muted-foreground">پرداخت حمل هنگام تحویل</span>
                  ) : null}
                </div>
              </div>
            </AccordionContent>
          </AccordionItem>
        </Accordion>

        <OrderFooter
          order={order}
          copiedOrderId={copiedOrderId}
          onCopyAddress={onCopyAddress}
          onDownloadInvoice={onDownloadInvoice}
          onReorder={onReorder}
        />
      </CardContent>
    </Card>
  );
}
