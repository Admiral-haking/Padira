'use client';

import { CircleHelp } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import CurrencyMark from '@/components/product/currency-mark';
import type { ProductVariantDetail, VariantAttributeDefinition } from '../data';
import { FORMATTER } from './view-client-helpers';

type ProductVariantMatrixProps = {
  variants: ProductVariantDetail[];
  variantAttributes: VariantAttributeDefinition[];
};

/**
 * Side-by-side comparison table of a product's own variants (backlog item 14).
 * Columns are the variant-defining attributes plus price and stock so a buyer
 * can compare تنوع‌ها بدون کلیک روی هرکدام. Rendered only when there are at
 * least two variants and at least one distinguishing attribute.
 */
export default function ProductVariantMatrix({
  variants,
  variantAttributes,
}: ProductVariantMatrixProps) {
  if (variants.length < 2 || variantAttributes.length === 0) return null;

  const helpLabel = 'راهنمای مقایسه تنوع‌های کالا';

  return (
    <section
      aria-labelledby="variant-matrix-title"
      className="mt-6 rounded-2xl border bg-card p-4 md:mt-8 md:p-5"
    >
      <header className="mb-3 flex items-center gap-1">
        <h2 id="variant-matrix-title" className="text-base font-bold md:text-lg">
          مقایسه تنوع‌های این کالا
        </h2>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={helpLabel}
          onClick={() => window.dispatchEvent(new CustomEvent('site-help:open'))}
          className="size-9 text-muted-foreground"
        >
          <CircleHelp aria-hidden="true" className="size-4" />
        </Button>
      </header>

      <Table dir="rtl" className="min-w-[480px]">
        <TableHeader>
          <TableRow className="bg-muted/50 hover:bg-muted/50">
            {variantAttributes.map((attr) => (
              <TableHead key={attr.key} className="whitespace-nowrap text-foreground">
                {attr.label}
              </TableHead>
            ))}
            <TableHead className="whitespace-nowrap text-foreground">قیمت</TableHead>
            <TableHead className="whitespace-nowrap text-foreground">موجودی</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {variants.map((variant) => {
            const inStock = variant.inventoryQuantity > 0;
            return (
              <TableRow key={variant.id}>
                {variantAttributes.map((attr) => (
                  <TableCell key={attr.key} className="whitespace-nowrap font-semibold">
                    {variant.variantAttributeValues[attr.key] ?? '—'}
                  </TableCell>
                ))}
                <TableCell>
                  <div className="flex flex-col gap-1">
                    <span className="flex items-center gap-1 font-bold">
                      {FORMATTER.format(Math.max(0, Math.floor(variant.finalPrice ?? 0)))}
                      <CurrencyMark size={17} />
                    </span>
                    {variant.discountPercent ? (
                      <span className="text-xs text-destructive">
                        {variant.discountPercent.toLocaleString('fa-IR')}٪ تخفیف
                      </span>
                    ) : null}
                  </div>
                </TableCell>
                <TableCell>
                  <Badge
                    variant="outline"
                    className={
                      inStock
                        ? 'border-success/30 bg-success/[0.06] text-success'
                        : 'text-muted-foreground'
                    }
                  >
                    {inStock ? 'موجود' : 'ناموجود'}
                  </Badge>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </section>
  );
}
