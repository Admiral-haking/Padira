'use client';

import Link from 'next/link';
import { Box, Button, Stack, Typography } from '@mui/material';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
export function StorefrontHeader({ children }: { children: React.ReactNode }) {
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
    <Box
      component="nav"
      aria-label="دسته‌بندی محصولات"
      sx={{
        overflowX: 'auto',
        scrollbarWidth: 'none',
        '&::-webkit-scrollbar': { display: 'none' },
      }}
    >
      <Stack direction="row" gap={0.5} sx={{ minWidth: 'max-content', px: { xs: 1, md: 0 } }}>
        {items.map((item) => (
          <Button
            key={item.href}
            component={Link}
            href={item.href}
            color="inherit"
            sx={{ minHeight: 44, whiteSpace: 'nowrap', borderRadius: 1.5 }}
          >
            {item.label}
          </Button>
        ))}
      </Stack>
    </Box>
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
    <Stack gap={0.25} alignItems="flex-start" dir="rtl">
      <Stack direction="row" gap={1} alignItems="baseline">
        <Typography
          component="strong"
          sx={{ fontSize: { xs: 16, md: 18 }, fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}
        >
          {price.toLocaleString('fa-IR')} تومان
        </Typography>
        {discounted ? (
          <Typography
            component="del"
            variant="caption"
            color="text.secondary"
            sx={{ fontVariantNumeric: 'tabular-nums' }}
          >
            {originalPrice.toLocaleString('fa-IR')}
          </Typography>
        ) : null}
      </Stack>
      {discounted && discountPercent ? (
        <Badge variant="destructive" className="min-h-6 rounded-full px-2 font-semibold">
          {`${discountPercent.toLocaleString('fa-IR')}٪ تخفیف`}
        </Badge>
      ) : null}
    </Stack>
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
export function ProductGallery({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Box
      component="section"
      aria-label={`گالری ${title}`}
      sx={{
        minWidth: 0,
        '& button:focus-visible': {
          outline: '3px solid',
          outlineColor: 'secondary.main',
          outlineOffset: 2,
        },
        '@media (prefers-reduced-motion: reduce)': {
          '& *': { transition: 'none !important', animation: 'none !important' },
        },
      }}
    >
      {children}
    </Box>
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
    <Stack
      component="header"
      direction="row"
      alignItems="baseline"
      justifyContent="space-between"
      gap={2}
      sx={{ mb: 2 }}
    >
      <Typography component="h2" variant="h5" sx={{ fontWeight: 800, letterSpacing: '-0.02em' }}>
        {title}
      </Typography>
      {href ? (
        <Button
          component={Link}
          href={href}
          variant="text"
          sx={{ minHeight: 44, whiteSpace: 'nowrap' }}
        >
          {actionLabel}
        </Button>
      ) : null}
    </Stack>
  );
}
export function StorefrontEmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <Box
      role="status"
      sx={{
        py: 7,
        px: 2,
        textAlign: 'center',
        border: '1px dashed',
        borderColor: 'divider',
        borderRadius: 2,
      }}
    >
      <Typography component="h2" variant="h6" sx={{ fontWeight: 800 }}>
        {title}
      </Typography>
      {description ? (
        <Typography color="text.secondary" sx={{ mt: 1 }}>
          {description}
        </Typography>
      ) : null}
      {action ? <Box sx={{ mt: 2 }}>{action}</Box> : null}
    </Box>
  );
}
