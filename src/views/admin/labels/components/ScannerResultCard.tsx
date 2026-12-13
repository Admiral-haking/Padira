'use client';

import Link from 'next/link';
import { Pencil, Plus, QrCode } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import type { LabelVariantRow } from '../labels-types';

const MARKET_LABELS: Record<string, string> = {
  digikala: 'دیجی‌کالا',
  snapp: 'اسنپ‌شاپ',
  basalaam: 'باسلام',
};

function fa(value: number | string) {
  return String(value).replace(/\d/g, (digit) => '۰۱۲۳۴۵۶۷۸۹'[Number(digit)]);
}

function Field({ label, value, ltr }: { label: string; value: string; ltr?: boolean }) {
  return (
    <div className="min-w-0">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={`mt-1 break-all text-sm font-semibold ${ltr ? '[direction:ltr] text-start' : ''}`}>
        {value || '—'}
      </p>
    </div>
  );
}

export default function ScannerResultCard({
  item,
  scannedCode,
  onAdd,
}: {
  item: LabelVariantRow;
  scannedCode: string;
  onAdd: () => void;
}) {
  const traits = [item.colorName, ...item.attributes.map((attr) => attr.value)]
    .filter(Boolean)
    .join(' · ');

  return (
    <div className="rounded-xl border-2 border-emerald-300 bg-emerald-50 p-4 dark:border-emerald-900 dark:bg-emerald-950/20">
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-lg font-bold leading-snug">{item.title}</h2>
            {traits ? <p className="mt-1 text-sm text-muted-foreground">{traits}</p> : null}
          </div>
          <Badge variant="outline" className="max-w-[45%] break-all font-mono [direction:ltr]">
            <QrCode className="size-3" />
            {scannedCode}
          </Badge>
        </div>

        <Separator />

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Field label="بارکد سایت" value={item.barcode ?? ''} ltr />
          <Field label="SKU" value={item.sku} ltr />
          <Field label="موجودی" value={fa(item.quantity)} />
          <Field
            label="قیمت"
            value={item.finalPrice ? `${item.finalPrice.toLocaleString('fa-IR')} تومان` : ''}
          />
        </div>

        <div>
          <p className="mb-2 text-xs text-muted-foreground">کدهای فروشندگی</p>
          <div className="flex flex-wrap gap-2">
            {item.sellerCodes.length === 0 ? (
              <span className="text-sm text-muted-foreground">این تنوع کد فروشندگی ثبت‌شده ندارد.</span>
            ) : (
              item.sellerCodes.map((seller) => (
                <Badge key={seller.service} variant="outline" className="break-all">
                  {MARKET_LABELS[seller.service] ?? seller.service}:{' '}
                  {seller.code || seller.serviceVariantId || '—'}
                </Badge>
              ))
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button onClick={onAdd}>
            <Plus className="size-4" />
            افزودن به صف چاپ
          </Button>
          <Button asChild variant="outline">
            <Link href={`/admin/catalog/products/save?id=${item.productId}`} target="_blank">
              <Pencil className="size-4" />
              ویرایش کالا
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link
              href={`/admin/catalog/variants?q=${encodeURIComponent(item.barcode || item.sku)}`}
              target="_blank"
            >
              <Pencil className="size-4" />
              ویرایش بارکد
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
