import { memo } from 'react';
import { CheckCircle2, Palette } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { faNumber } from '@/components/admin/admin-tokens';
import type { VariantResponse } from './type';

export const VariantsPageSummary = memo(function VariantsPageSummary({
  items,
}: {
  items: VariantResponse[];
}) {
  const colored = items.filter((item) => Boolean(item.colorName || item.colorKey)).length;
  return (
    <div
      className="flex min-w-0 flex-wrap items-center gap-2 px-1"
      aria-label="خلاصه وضعیت واریانت‌ها"
    >
      <Badge variant="outline" className="gap-1 border-emerald-200 text-emerald-700">
        <CheckCircle2 className="size-3.5" aria-hidden="true" />
        {faNumber(items.filter((item) => item.active !== false).length)} فعال
      </Badge>
      <Badge variant="outline" className="gap-1">
        <Palette className="size-3.5" aria-hidden="true" />
        {faNumber(colored)} رنگ‌دار
      </Badge>
    </div>
  );
});
