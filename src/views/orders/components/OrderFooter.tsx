import Link from 'next/link';
import { Check, Copy, Download, RotateCcw } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { Invoice } from '../orders-types';

type OrderFooterProps = {
  order: Invoice;
  copiedOrderId: string | null;
  onCopyAddress: (order: Invoice) => void;
  onDownloadInvoice: (order: Invoice) => void;
  onReorder: (order: Invoice) => void;
};

export default function OrderFooter({ order, copiedOrderId, onCopyAddress, onDownloadInvoice, onReorder }: OrderFooterProps) {
  const isCopied = copiedOrderId === (order._id || order.number);
  const canReorder =
    order.status === 'canceled' ||
    order.status === 'refunded' ||
    order.progress?.current === 'order-finished';

  return (
    <>
      <div className="flex flex-col justify-between gap-3 border-t pt-3 sm:flex-row sm:items-center">
        {order.addressSnapshot?.address ? (
          <Button type="button" variant="outline" size="sm" className="hidden sm:inline-flex" onClick={() => onCopyAddress(order)}>
            {isCopied ? <Check aria-hidden="true" className="text-success" /> : <Copy aria-hidden="true" />}
            {isCopied ? 'کپی شد' : 'کپی آدرس'}
          </Button>
        ) : <span />}
        <div className="flex w-full gap-2 sm:w-auto">
          {canReorder ? (
            <Button type="button" size="sm" className="flex-1 sm:flex-none" onClick={() => onReorder(order)}>
              <RotateCcw aria-hidden="true" /> خرید مجدد
            </Button>
          ) : null}
          <Button type="button" variant="outline" size="sm" className="flex-1 sm:flex-none" onClick={() => onDownloadInvoice(order)}>
            <Download aria-hidden="true" /> دانلود فاکتور
          </Button>
        </div>
      </div>

      {order.reviewToken ? (
        <section className="mt-4 rounded-lg border border-dashed border-primary/30 bg-primary/[0.04] p-4 md:p-5">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="space-y-1">
              <h3 className="text-sm font-bold">نظر شما دربارهٔ این خرید</h3>
              <p className="text-sm text-muted-foreground">برای ثبت نظر مستقیم وارد فرم شوید. نیازی به کد پیامک نیست.</p>
              <div className="flex gap-2">
                {order.reviewStatus === 'completed' ? <Badge variant="secondary">ثبت شده</Badge> : null}
                {order.reviewStatus === 'expired' ? <Badge variant="outline" className="border-warning/40 bg-warning/15 text-warning-foreground">منقضی شده</Badge> : null}
              </div>
            </div>
            <Button asChild variant="outline" size="sm" disabled={order.reviewStatus === 'expired'}>
              <Link href={`/review/${order.reviewToken}`}>{order.reviewStatus === 'completed' ? 'مشاهده نظر' : 'افزودن نظر'}</Link>
            </Button>
          </div>
        </section>
      ) : null}
    </>
  );
}
