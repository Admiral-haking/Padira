import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import CopyableOrderValue from '@/components/admin/copyable-order-value';

type Props = {
  paymentMethod?: string;
  invoicePaymentMethod?: string;
  paymentStatus?: string;
  paymentTransactionId?: string;
  paymentToken?: string;
  canMutateSnappPay: boolean;
  isPending: boolean;
  isSingleItem: boolean;
  onUpdate: () => void;
  onCancel: () => void;
};

export default function InvoicePaymentCard({
  paymentMethod,
  invoicePaymentMethod,
  paymentStatus,
  paymentTransactionId,
  paymentToken,
  canMutateSnappPay,
  isPending,
  isSingleItem,
  onUpdate,
  onCancel,
}: Props) {
  const isSnappPay = paymentMethod === 'snapppay';
  return (
    <Card className="rounded-lg">
      <CardHeader>
        <CardTitle>اطلاعات پرداخت</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <CopyableOrderValue
            label="روش پرداخت"
            value={isSnappPay ? 'اسنپ‌پی' : invoicePaymentMethod}
          >
            روش پرداخت: {isSnappPay ? 'اسنپ‌پی' : (invoicePaymentMethod ?? '—')}
          </CopyableOrderValue>
          {paymentStatus ? (
            <CopyableOrderValue label="وضعیت پرداخت" value={paymentStatus}>
              وضعیت پرداخت: {paymentStatus}
            </CopyableOrderValue>
          ) : null}
          {paymentTransactionId ? (
            <CopyableOrderValue
              label={isSnappPay ? 'شناسه تراکنش اسنپ‌پی' : 'شناسه تراکنش'}
              value={paymentTransactionId}
            >
              {isSnappPay ? 'شناسه تراکنش اسنپ‌پی' : 'شناسه تراکنش'}:{' '}
              <span dir="ltr">{paymentTransactionId}</span>
            </CopyableOrderValue>
          ) : null}
          {paymentToken ? (
            <CopyableOrderValue label="توکن پرداخت" value={paymentToken}>
              <span dir="ltr" className="break-all">
                Payment Token: {paymentToken}
              </span>
            </CopyableOrderValue>
          ) : null}
        </div>
        {isSnappPay ? (
          <>
            <Separator />
            <div className="space-y-2">
              <Button
                type="button"
                variant="outline"
                className="w-full border-warning/40 text-warning"
                disabled={!canMutateSnappPay || isPending || isSingleItem}
                onClick={onUpdate}
              >
                ویرایش و آپدیت اسنپ‌پی
              </Button>
              <Button
                type="button"
                variant="destructive"
                className="w-full"
                disabled={!canMutateSnappPay || isPending}
                onClick={onCancel}
              >
                کنسل کامل اسنپ‌پی
              </Button>
              {!canMutateSnappPay ? (
                <p className="text-xs text-muted-foreground">
                  آپدیت و کنسل فقط برای پرداخت اسنپ‌پی نهایی‌شده فعال است.
                </p>
              ) : isSingleItem ? (
                <p className="text-xs text-muted-foreground">
                  فقط یک آیتم در سفارش باقی مانده است؛ امکان آپدیت نیست و تنها می‌توانید سفارش را
                  لغو کنید.
                </p>
              ) : null}
            </div>
          </>
        ) : null}
      </CardContent>
    </Card>
  );
}
