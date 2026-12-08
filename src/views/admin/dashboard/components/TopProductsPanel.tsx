'use client';

import Link from 'next/link';

import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { dashboardColor, faNumber, faToman, readoutSx } from '../dashboard-tokens';

type TopProduct = {
  productId?: string | null;
  title: string;
  revenue: number;
  quantity?: number;
};

/** Best-selling products as a ranked bar list. */
export default function TopProductsPanel({
  products,
  isFetching,
}: {
  products: TopProduct[];
  isFetching: boolean;
}) {
  const max = products.reduce((peak, item) => Math.max(peak, item.revenue), 0) || 1;

  return (
    <Card
      data-ui="dashboard-top-products"
      className="h-full min-w-0 gap-0 border-border bg-card p-0 text-card-foreground shadow-none"
    >
      <CardHeader className="flex flex-row items-center justify-between gap-2 px-4 pb-0 pt-4 md:px-5 md:pt-5">
        <div className="min-w-0">
          <h2 className="text-[0.906rem] font-extrabold leading-6">پرفروش‌ترین محصولات</h2>
          <p className="mt-0.5 text-xs leading-6 text-muted-foreground">درآمد و تعداد فروش</p>
        </div>
        <Badge variant="outline" className="shrink-0 rounded-md text-[0.71875rem]">
          ۳۰ روز اخیر
        </Badge>
      </CardHeader>

      <CardContent className="p-4 md:p-5">
        {products.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {isFetching ? 'در حال بارگذاری…' : 'فروشی در این بازه ثبت نشده است.'}
          </p>
        ) : (
          <div className="space-y-4">
            {products.map((product, index) => (
              <div key={product.productId ?? product.title} className="space-y-2">
                <div className="flex items-baseline gap-2">
                  <span className="w-4 shrink-0 text-xs text-muted-foreground" style={readoutSx}>
                    {faNumber(index + 1)}
                  </span>
                  {product.productId ? (
                    <Link
                      href={`/admin/catalog/products/${product.productId}`}
                      className="min-w-0 flex-1 truncate text-[0.8125rem] font-semibold text-foreground no-underline hover:text-accent"
                    >
                      {product.title}
                    </Link>
                  ) : (
                    <span className="min-w-0 flex-1 truncate text-[0.8125rem] font-semibold">
                      {product.title}
                    </span>
                  )}
                  <span className="shrink-0 text-xs font-extrabold tabular-nums" style={readoutSx}>
                    {faToman(product.revenue)}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <div className="h-2 flex-1 overflow-hidden rounded bg-muted">
                    <div
                      className="h-full rounded transition-[width] duration-300 ease-out"
                      style={{
                        width: `${(product.revenue / max) * 100}%`,
                        backgroundColor: dashboardColor('secondary.main'),
                      }}
                    />
                  </div>
                  {typeof product.quantity === 'number' ? (
                    <span className="shrink-0 text-[0.71875rem] text-muted-foreground">
                      {faNumber(product.quantity)} فروش
                    </span>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
