import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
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
    <Card className="rounded-lg">
      <CardHeader>
        <CardTitle>جمع مبالغ</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm text-muted-foreground">مجموع محصولات</span>
          <CopyableOrderValue label="مجموع محصولات" value={subtotal}>
            {formatToman(subtotal)}
          </CopyableOrderValue>
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm text-muted-foreground">تخفیف‌ها</span>
          <CopyableOrderValue label="تخفیف‌ها" value={discountTotal}>
            -{formatToman(discountTotal)}
          </CopyableOrderValue>
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm text-muted-foreground">هزینه ارسال</span>
          <CopyableOrderValue label="هزینه ارسال" value={shippingCostLabel}>
            {shippingCostLabel}
          </CopyableOrderValue>
        </div>
        <Separator />
        <div className="flex items-center justify-between gap-3">
          <span className="font-bold">مبلغ کل</span>
          <CopyableOrderValue label="مبلغ کل" value={grandTotal}>
            {formatToman(grandTotal)}
          </CopyableOrderValue>
        </div>
      </CardContent>
    </Card>
  );
}
