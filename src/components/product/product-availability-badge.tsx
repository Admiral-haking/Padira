import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

export function ProductAvailabilityBadge({
  inStock,
  lowStock,
  stockCount,
}: {
  inStock: boolean;
  lowStock?: boolean;
  stockCount?: number | null;
}) {
  const label = !inStock
    ? 'ناموجود'
    : lowStock
      ? `موجودی محدود${typeof stockCount === 'number' ? `؛ ${stockCount.toLocaleString('fa-IR')} عدد` : ''}`
      : 'موجود';

  return (
    <Badge
      variant="outline"
      aria-label={`وضعیت موجودی: ${label}`}
      className={cn(
        'min-h-7 rounded-full px-2 font-semibold',
        !inStock && 'border-border bg-muted text-muted-foreground',
        inStock && lowStock && 'border-accent/40 bg-accent/15 text-foreground',
        inStock && !lowStock && 'border-success/40 bg-success/15 text-success-foreground',
      )}
    >
      {label}
    </Badge>
  );
}
