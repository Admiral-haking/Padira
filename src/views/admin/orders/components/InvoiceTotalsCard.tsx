import { Card, CardContent, Divider, Stack, Typography } from '@mui/material';

import CopyableOrderValue from '@/components/admin/copyable-order-value';
import { formatToman } from '../constants';

type InvoiceTotalsCardProps = {
  subtotal: number;
  discountTotal: number;
  shippingCostLabel: string;
  grandTotal: number;
};

export function InvoiceTotalsCard({
  subtotal,
  discountTotal,
  shippingCostLabel,
  grandTotal,
}: InvoiceTotalsCardProps) {
  return (
    <Card variant="outlined" sx={{ borderRadius: 1 }}>
      <CardContent>
        <Stack spacing={1.5}>
          <Typography variant="h6">جمع مبالغ</Typography>
          <Stack direction="row" justifyContent="space-between">
            <Typography variant="body2" color="text.secondary">
              مجموع محصولات
            </Typography>
            <CopyableOrderValue label="مجموع محصولات" value={subtotal}>
              {formatToman(subtotal)}
            </CopyableOrderValue>
          </Stack>
          <Stack direction="row" justifyContent="space-between">
            <Typography variant="body2" color="text.secondary">
              تخفیف‌ها
            </Typography>
            <CopyableOrderValue label="تخفیف‌ها" value={discountTotal}>
              -{formatToman(discountTotal)}
            </CopyableOrderValue>
          </Stack>
          <Stack direction="row" justifyContent="space-between">
            <Typography variant="body2" color="text.secondary">
              هزینه ارسال
            </Typography>
            <CopyableOrderValue label="هزینه ارسال" value={shippingCostLabel}>
              {shippingCostLabel}
            </CopyableOrderValue>
          </Stack>
          <Divider flexItem sx={{ my: 1 }} />
          <Stack direction="row" justifyContent="space-between">
            <Typography variant="subtitle1" fontWeight={700}>
              مبلغ کل
            </Typography>
            <CopyableOrderValue label="مبلغ کل" value={grandTotal}>
              {formatToman(grandTotal)}
            </CopyableOrderValue>
          </Stack>
        </Stack>
      </CardContent>
    </Card>
  );
}
