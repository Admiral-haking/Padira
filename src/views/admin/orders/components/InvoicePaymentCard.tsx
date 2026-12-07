import { Button, Card, CardContent, Divider, Stack, Typography } from '@mui/material';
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
    <Card variant="outlined" sx={{ borderRadius: 1 }}>
      <CardContent>
        <Stack spacing={1.5}>
          <Typography variant="h6">اطلاعات پرداخت</Typography>
          <Stack spacing={0.75}>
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
              <CopyableOrderValue
                label="توکن پرداخت"
                value={paymentToken}
                sx={{ wordBreak: 'break-all', direction: 'ltr' }}
              >
                Payment Token: {paymentToken}
              </CopyableOrderValue>
            ) : null}
          </Stack>
          {isSnappPay ? (
            <>
              <Divider flexItem />
              <Stack spacing={1}>
                <Button
                  variant="outlined"
                  color="warning"
                  disabled={!canMutateSnappPay || isPending || isSingleItem}
                  onClick={onUpdate}
                >
                  ویرایش و آپدیت اسنپ‌پی
                </Button>
                <Button
                  variant="outlined"
                  color="error"
                  disabled={!canMutateSnappPay || isPending}
                  onClick={onCancel}
                >
                  کنسل کامل اسنپ‌پی
                </Button>
                {!canMutateSnappPay ? (
                  <Typography variant="caption" color="text.secondary">
                    آپدیت و کنسل فقط برای پرداخت اسنپ‌پی نهایی‌شده فعال است.
                  </Typography>
                ) : isSingleItem ? (
                  <Typography variant="caption" color="text.secondary">
                    فقط یک آیتم در سفارش باقی مانده است؛ امکان آپدیت نیست و تنها می‌توانید سفارش را
                    لغو کنید.
                  </Typography>
                ) : null}
              </Stack>
            </>
          ) : null}
        </Stack>
      </CardContent>
    </Card>
  );
}
