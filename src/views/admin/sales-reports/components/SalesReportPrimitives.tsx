import Image from 'next/image';
import { ImageOff } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import type { SalesReportItem } from '../sales-report.types';
import { formatNumber } from '../sales-report.utils';

export function ProductMini({ item }: { item?: SalesReportItem }) {
  if (!item) return <p className="text-sm">بدون داده</p>;
  return (
    <div className="flex items-center gap-3">
      <div className="grid size-[52px] shrink-0 place-items-center overflow-hidden rounded-md border bg-muted">
        {item.imageUrl ? (
          <Image
            src={item.imageUrl}
            alt={item.title}
            width={52}
            height={52}
            style={{ objectFit: 'cover', width: '100%', height: '100%' }}
          />
        ) : (
          <ImageOff aria-hidden="true" className="size-4 text-muted-foreground" />
        )}
      </div>
      <div className="min-w-0">
        <p className="truncate text-sm font-black leading-6">{item.title}</p>
        <p className="truncate text-xs text-muted-foreground">
          {item.variantSummary || item.sku || 'واریانت اصلی'}
        </p>
      </div>
    </div>
  );
}

export function MetricCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <Card className="min-h-[104px] gap-0 border bg-primary/[0.04] p-4 shadow-none">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-lg font-black">{value}</p>
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </Card>
  );
}

export function FeaturedProductCard({
  title,
  item,
  value,
}: {
  title: string;
  item?: SalesReportItem;
  value?: string;
}) {
  return (
    <Card className="gap-0 border p-4 shadow-none">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 space-y-2">
          <p className="text-sm font-black">{title}</p>
          <ProductMini item={item} />
        </div>
        {value ? (
          <Badge variant="outline" className="shrink-0 font-extrabold text-primary">
            {value}
          </Badge>
        ) : null}
      </div>
    </Card>
  );
}

export function PlatformBreakdownChips({ item }: { item: SalesReportItem }) {
  if (!item.platformBreakdown.length)
    return <span className="text-xs text-muted-foreground">بدون فروش</span>;
  return (
    <div className="flex flex-wrap gap-1.5">
      {item.platformBreakdown.map((row) => (
        <Badge
          key={`${item.variantId}:${row.platform}:${row.vendorId}`}
          variant="outline"
          className="max-w-[240px] rounded-md truncate"
        >
          {row.platformLabel} / {row.vendorLabel}: {formatNumber(row.units)}
        </Badge>
      ))}
    </div>
  );
}
