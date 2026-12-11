import type { ReactElement } from 'react';
import { FileText, Newspaper, Package, Tags } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';

import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import CurrencyMark from '@/components/product/currency-mark';
import { faNumber, formatPrice } from '@/components/product/card.shared';
import type { SearchEntityType, SiteSearchItem } from '../loaders';

export const TYPE_LABELS: Record<SearchEntityType, string> = {
  product: 'کالا',
  category: 'دسته‌بندی',
  blogPost: 'بلاگ',
  page: 'صفحه',
};

export const TYPE_ICONS: Record<SearchEntityType, ReactElement> = {
  product: <Package aria-hidden="true" className="size-4" />,
  category: <Tags aria-hidden="true" className="size-4" />,
  blogPost: <Newspaper aria-hidden="true" className="size-4" />,
  page: <FileText aria-hidden="true" className="size-4" />,
};

export function SearchResultCard({ item }: { item: SiteSearchItem }) {
  const isProduct = item.entityType === 'product';

  return (
    <Link href={item.url} className="block h-full rounded-xl no-underline">
      <Card
        className={cn(
          'h-full p-3 transition-colors hover:border-foreground/30 sm:p-4',
          isProduct && 'sm:p-4',
        )}
      >
        <div
          className={cn(
            'flex flex-col gap-3 md:flex-row md:items-center',
            isProduct ? 'sm:flex-col' : 'sm:flex-row',
          )}
        >
          {item.imageUrl ? (
            <div
              className={cn(
                'shrink-0 overflow-hidden rounded-lg bg-muted',
                isProduct
                  ? 'h-[148px] w-full p-2 sm:h-[178px] md:h-[72px] md:w-[72px]'
                  : 'h-[148px] w-full sm:h-[72px] sm:w-[72px] md:h-[72px] md:w-[72px]',
              )}
            >
              <Image
                src={item.imageUrl}
                width={72}
                height={72}
                alt={item.title}
                loading="lazy"
                className={cn('size-full', isProduct ? 'object-contain' : 'object-cover')}
              />
            </div>
          ) : (
            <div
              className={cn(
                'grid shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground',
                isProduct
                  ? 'h-[120px] w-full sm:h-[146px] md:h-[72px] md:w-[72px]'
                  : 'h-[120px] w-full sm:h-[72px] sm:w-[72px] md:h-[72px] md:w-[72px]',
              )}
            >
              {TYPE_ICONS[item.entityType]}
            </div>
          )}

          <div className="min-w-0 flex-1">
            <div className="mb-2">
              <Badge variant="outline" className="gap-1.5">
                {TYPE_ICONS[item.entityType]}
                {TYPE_LABELS[item.entityType]}
              </Badge>
            </div>
            <h2
              className={cn(
                'overflow-hidden text-ellipsis text-sm font-semibold text-foreground',
                isProduct ? 'line-clamp-2 min-h-[3.2em] leading-6' : 'whitespace-nowrap',
              )}
            >
              {item.title}
            </h2>
            {item.excerpt ? (
              <p className="mt-1 line-clamp-2 text-sm leading-6 text-muted-foreground">
                {item.excerpt}
              </p>
            ) : null}
            {isProduct && typeof item.price === 'number' ? (
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <span className="text-sm font-bold md:text-base">{formatPrice(item.price)}</span>
                <CurrencyMark size={18} />
                {typeof item.discountPercent === 'number' && item.discountPercent > 0 ? (
                  <Badge className="rounded px-1.5 py-0.5 text-[11px]">
                    {faNumber(item.discountPercent)}٪
                  </Badge>
                ) : null}
                {item.inStock === false ? (
                  <span className="text-xs text-muted-foreground">ناموجود</span>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      </Card>
    </Link>
  );
}
