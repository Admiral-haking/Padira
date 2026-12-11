import Link from 'next/link';

import { Button } from '@/components/ui/button';
import type { ProductDetailData } from '../data';

/**
 * A small, crawlable commerce hub near the product recommendations. These are
 * real category destinations for the current SKU, rather than manufactured
 * keyword links.
 */
export default function ProductShoppingLinks({
  product,
}: {
  product: Pick<ProductDetailData, 'categories' | 'title'>;
}) {
  const categories = Array.from(
    new Map(
      product.categories
        .filter((category) => category.path?.trim() && category.name?.trim())
        .map((category) => [category.path, category]),
    ).values(),
  );

  if (categories.length === 0) return null;

  return (
    <nav
      aria-label={'مسیرهای خرید مرتبط با ' + product.title}
      className="mt-5 flex flex-wrap items-center gap-2"
    >
      <span className="me-1 text-sm font-bold">ادامهٔ خرید:</span>
      <Button asChild size="sm" variant="outline" className="min-h-10 rounded-full">
        <Link href="/store">همهٔ کالاها</Link>
      </Button>
      {categories.map((category) => (
        <Button
          key={category.id}
          asChild
          size="sm"
          variant="outline"
          className="min-h-10 rounded-full"
        >
          <Link href={'/store/' + category.path}>{'خرید ' + category.name}</Link>
        </Button>
      ))}
    </nav>
  );
}
