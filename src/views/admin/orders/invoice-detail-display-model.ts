import { ORDER_PROGRESS_FREEZE_MS } from '@/orders/constants/progress';
import { formatToman } from './constants';
import { dateFormatter, statusProgress, type InvoiceView } from './detail-helpers';

export function buildInvoiceDetailDisplayModel(
  invoice: InvoiceView,
  currentStatus?: InvoiceView['status'] | null,
) {
  const statusValue = currentStatus ?? invoice.status;
  const progressView = invoice.progress ?? null;
  const packagedPostedDate =
    progressView?.packagedPostedAt && !Number.isNaN(Date.parse(progressView.packagedPostedAt))
      ? new Date(progressView.packagedPostedAt)
      : null;
  const freezeDeadlineDate = packagedPostedDate
    ? new Date(packagedPostedDate.getTime() + ORDER_PROGRESS_FREEZE_MS)
    : null;
  const shippingPaymentMethod =
    invoice.shippingPaymentMethod === 'on_delivery' ? 'on_delivery' : 'online';

  return {
    statusValue,
    reachedStatuses: statusProgress(statusValue),
    progressView,
    freezeDeadlineLabel: freezeDeadlineDate ? dateFormatter.format(freezeDeadlineDate) : undefined,
    isFrozen: Boolean(
      (freezeDeadlineDate && Date.now() >= freezeDeadlineDate.getTime()) ||
      progressView?.current === 'order-finished',
    ),
    createdDate: dateFormatter.format(new Date(invoice.createdAt)),
    updatedDate: dateFormatter.format(new Date(invoice.updatedAt)),
    customerName: [invoice.addressSnapshot?.fname, invoice.addressSnapshot?.lname]
      .filter(Boolean)
      .join(' '),
    shippingPaymentMethod,
    shippingPaymentLabel:
      shippingPaymentMethod === 'on_delivery'
        ? 'پرداخت هنگام تحویل'
        : `پرداخت آنلاین (${formatToman(invoice.shippingTotal)})`,
    shippingCostLabel:
      shippingPaymentMethod === 'on_delivery'
        ? 'دریافت هنگام تحویل'
        : formatToman(invoice.shippingTotal),
  } as const;
}
