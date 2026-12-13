'use client';

import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { TAPIN_STATUS_LABELS as labels } from '@/services/tapin/statuses';

export type TapinFilterValues = {
  orderId: string;
  barcode: string;
  status: string;
  firstName: string;
  lastName: string;
  province: string;
  city: string;
  payType: string;
  orderType: string;
  createdAt: string;
  shopId: string;
};

type Props = {
  query: Pick<TapinFilterValues, 'orderId' | 'barcode' | 'status'>;
  advanced: Omit<TapinFilterValues, 'orderId' | 'barcode' | 'status'>;
  shops: Array<{ id: string; title: string }>;
  onQueryChange: (key: 'orderId' | 'barcode' | 'status', value: string) => void;
  onAdvancedChange: (key: keyof Props['advanced'], value: string) => void;
  onApply: () => void;
  onClear: () => void;
};

type Choice = { value: string; label: string };

function FilterField({
  label,
  value,
  onChange,
  choices,
  inputMode,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  choices?: Choice[];
  inputMode?: 'numeric' | 'text';
}) {
  const id = `tapin-filter-${label.replaceAll(/\s+/g, '-')}`;
  return (
    <div className="grid min-w-0 gap-1.5">
      <Label htmlFor={id} className="text-xs text-muted-foreground">
        {label}
      </Label>
      {choices ? (
        <select
          id={id}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="flex h-10 w-full min-w-0 rounded-md border bg-background px-3 text-sm text-foreground shadow-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
        >
          {choices.map((choice) => (
            <option key={choice.value} value={choice.value}>
              {choice.label}
            </option>
          ))}
        </select>
      ) : (
        <Input
          id={id}
          value={value}
          inputMode={inputMode}
          onChange={(event) => onChange(event.target.value)}
          className="h-10"
        />
      )}
    </div>
  );
}

export function TapinDashboardFilters({
  query,
  advanced,
  shops,
  onQueryChange,
  onAdvancedChange,
  onApply,
  onClear,
}: Props) {
  return (
    <Card>
      <CardContent className="py-5">
        <div className="grid items-end gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(10rem,1fr)_auto_auto]">
          <FilterField
            label="شناسه سفارش تاپین"
            value={query.orderId}
            inputMode="numeric"
            onChange={(value) => onQueryChange('orderId', value.replace(/\D/g, ''))}
          />
          <FilterField
            label="بارکد"
            value={query.barcode}
            onChange={(value) => onQueryChange('barcode', value.trim())}
          />
          <FilterField
            label="وضعیت"
            value={query.status}
            onChange={(value) => onQueryChange('status', value)}
            choices={[
              { value: '', label: 'همه' },
              ...Object.entries(labels).map(([value, title]) => ({ value, label: title })),
            ]}
          />
          <Button variant="outline" onClick={onApply} className="h-10">
            اعمال فیلتر
          </Button>
          <Button variant="ghost" onClick={onClear} className="h-10">
            پاک‌کردن
          </Button>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {(
            [
              ['firstName', 'نام'],
              ['lastName', 'نام خانوادگی'],
              ['province', 'کد استان'],
              ['city', 'کد شهر'],
              ['createdAt', 'تاریخ ثبت'],
            ] as const
          ).map(([key, label]) => (
            <FilterField
              key={key}
              label={label}
              value={advanced[key]}
              onChange={(value) => onAdvancedChange(key, value)}
            />
          ))}
          <FilterField
            label="نوع پرداخت"
            value={advanced.payType}
            onChange={(value) => onAdvancedChange('payType', value)}
            choices={[
              { value: '', label: 'همه' },
              { value: '1', label: 'آنلاین' },
              { value: '2', label: 'پس‌کرایه' },
              { value: '3', label: 'اعتباری' },
            ]}
          />
          <FilterField
            label="نوع سفارش"
            value={advanced.orderType}
            onChange={(value) => onAdvancedChange('orderType', value)}
            choices={[
              { value: '', label: 'همه' },
              { value: '1', label: 'پستی' },
              { value: '3', label: 'تیپاکس' },
              { value: '5', label: 'باربری' },
            ]}
          />
          <FilterField
            label="فروشگاه"
            value={advanced.shopId}
            onChange={(value) => onAdvancedChange('shopId', value)}
            choices={[
              { value: '', label: 'همه' },
              ...shops.map((shop) => ({ value: shop.id, label: shop.title })),
            ]}
          />
        </div>
      </CardContent>
    </Card>
  );
}
