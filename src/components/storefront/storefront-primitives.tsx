'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';

export function StorefrontHeader({ children }: { children: ReactNode }) {
  return (
    <header
      data-ui="public-header"
      className={cn(
        'relative z-10',
        '[&:is(a,button,input):focus-visible]:outline-none',
        '[&:is(a,button,input):focus-visible]:ring-2',
        '[&:is(a,button,input):focus-visible]:ring-ring',
      )}
    >
      {children}
    </header>
  );
}
export function CategoryNav({ items }: { items: Array<{ href: string; label: string }> }) {
  return (
    <nav
      aria-label="دسته‌بندی محصولات"
      className="overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      <div className="flex min-w-max gap-1 px-2 md:px-0">
        {items.map((item) => (
          <Button key={item.href} asChild variant="ghost" className="h-11 shrink-0 rounded-lg">
            <Link href={item.href}>{item.label}</Link>
          </Button>
        ))}
      </div>
    </nav>
  );
}
export function PriceBlock({
  price,
  originalPrice,
  discountPercent,
}: {
  price: number;
  originalPrice?: number | null;
  discountPercent?: number | null;
}) {
  const discounted = typeof originalPrice === 'number' && originalPrice > price;
  return (
    <div className="flex flex-col items-start gap-1" dir="rtl">
      <div className="flex items-baseline gap-2">
        <strong className="text-base font-extrabold tabular-nums md:text-lg">
          {price.toLocaleString('fa-IR')} تومان
        </strong>
        {discounted ? (
          <del className="text-xs text-muted-foreground tabular-nums">
            {originalPrice.toLocaleString('fa-IR')}
          </del>
        ) : null}
      </div>
      {discounted && discountPercent ? (
        <Badge variant="destructive" className="min-h-6 rounded-full px-2 font-semibold">
          {`${discountPercent.toLocaleString('fa-IR')}٪ تخفیف`}
        </Badge>
      ) : null}
    </div>
  );
}
export function AvailabilityBadge({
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
export function ProductGallery({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section
      aria-label={`گالری ${title}`}
      className="min-w-0 [&_button:focus-visible]:outline [&_button:focus-visible]:outline-[3px] [&_button:focus-visible]:outline-secondary [&_button:focus-visible]:outline-offset-2 motion-reduce:[&_*]:!animate-none motion-reduce:[&_*]:!transition-none"
    >
      {children}
    </section>
  );
}
export function SectionHeader({
  title,
  href,
  actionLabel = 'مشاهده همه',
}: {
  title: string;
  href?: string;
  actionLabel?: string;
}) {
  return (
    <header className="mb-4 flex items-baseline justify-between gap-4">
      <h2 className="text-xl font-extrabold tracking-tight">{title}</h2>
      {href ? (
        <Button asChild variant="link" className="h-11 shrink-0 whitespace-nowrap px-2">
          <Link href={href}>{actionLabel}</Link>
        </Button>
      ) : null}
    </header>
  );
}
export function StorefrontEmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div role="status" className="rounded-xl border border-dashed px-4 py-14 text-center">
      <h2 className="text-lg font-extrabold">{title}</h2>
      {description ? <p className="mt-2 text-muted-foreground">{description}</p> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
