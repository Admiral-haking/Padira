'use client';

import Orderly from '@/components/orderly';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

type Props = {
  price: number;
  onPriceChange: (price: number) => void;
  onApply: () => void;
};

export default function ProductBulkPriceSection({ price, onPriceChange, onApply }: Props) {
  return (
    <Orderly
      buttonProps={{ children: 'همگام‌سازی قیمت', variant: 'contained' }}
      dialogProps={{ maxWidth: 'sm' }}
    >
      <div className="flex items-end gap-2">
        <label className="min-w-0 flex-1 space-y-1 text-sm font-medium">
          قیمت
          <Input
            value={price.toLocaleString('IR-fa')}
            inputMode="numeric"
            onChange={(event) => onPriceChange(parseInt(event.target.value.replace(/\D/g, ''), 10))}
          />
          <span className="text-xs font-normal text-muted-foreground">قیمت به تومان</span>
        </label>
        <Button type="button" onClick={onApply}>
          اعمال
        </Button>
      </div>
    </Orderly>
  );
}
