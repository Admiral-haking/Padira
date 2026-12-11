import Link from 'next/link';

import type { ProductDetailData } from '../data';

type ProductBreadcrumbProps = {
  categories: ProductDetailData['categories'];
  title: string;
};

/** Category trail above the product grid, kept on one scrollable line on phones. */
export default function ProductBreadcrumb({ categories, title }: ProductBreadcrumbProps) {
  return (
    <nav
      aria-label="مسیر دسترسی محصول"
      className="mb-0 flex min-w-0 items-center gap-1 overflow-x-auto whitespace-nowrap px-3 py-3 text-xs text-muted-foreground [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:mb-1 md:border-t md:border-border md:px-0 md:py-4"
    >
      <Link href="/" className="shrink-0 hover:text-accent">
        خانه
      </Link>
      <span aria-hidden="true">›</span>
      <Link href="/store" className="shrink-0 hover:text-accent">
        فروشگاه
      </Link>
      {categories.map((category) => (
        <span key={category.id} className="contents">
          <span aria-hidden="true">›</span>
          <Link href={`/store/${category.path}`} className="shrink-0 hover:text-accent">
            {category.name}
          </Link>
        </span>
      ))}
      <span aria-hidden="true">›</span>
      <span
        aria-current="page"
        className="max-w-[240px] truncate text-foreground sm:max-w-[240px] md:max-w-[380px]"
      >
        {title}
      </span>
    </nav>
  );
}
