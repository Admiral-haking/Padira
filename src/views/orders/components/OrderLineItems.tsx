import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import type { Invoice } from '../orders-types';
import { cleanVariantSummary, formatPrice, getLineImageSrc, stringifyId } from '../orders-helpers';

export default function OrderLineItems({ order }: { order: Invoice }) {
  return (
    <div className="space-y-3">
      {order.lines.map((line, index) => (
        <div key={`${stringifyId(line.productId)}-${stringifyId(line.variantId)}-${index}`}>
          {index > 0 ? <Separator className="mb-3 bg-border/70" /> : null}
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <img src={getLineImageSrc(line)} alt={line.title} className="size-16 shrink-0 rounded-md border bg-muted object-cover" />
              <div className="min-w-0 space-y-1">
                <p className="line-clamp-2 text-sm font-semibold leading-6">{line.title}</p>
                {line.variantSummary ? (
                  <div className="flex flex-wrap gap-1">
                    {cleanVariantSummary(line.variantSummary).split(' / ').filter(Boolean).map((spec) => (
                      <Badge key={spec} variant="outline" className="h-6 font-normal text-muted-foreground">{spec}</Badge>
                    ))}
                  </div>
                ) : null}
                <p className="text-xs text-muted-foreground">
                  {line.priceModel === 'fixed'
                    ? `تعداد: ${line.qty ?? 0}`
                    : `مقدار: ${line.requestedQty ?? 0} ${line.requestedUnit ?? line.unitOfMeasure ?? ''}`}
                </p>
              </div>
            </div>
            <p className="shrink-0 self-end text-sm font-bold sm:self-center">{formatPrice(line.lineTotal)}</p>
          </div>
        </div>
      ))}
    </div>
  );
}
