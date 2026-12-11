import Link from 'next/link';

import type { StoreCategoryContext } from '../data';

/** Compact category trail and heading above the product listing. */
export default function StoreCategoryHeader({ category }: { category: StoreCategoryContext }) {
  return (
    <header className="space-y-2">
      <nav aria-label="مسیر دسته‌بندی" className="hidden sm:block">
        <ol className="flex min-w-0 flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <li>
            <Link
              href="/"
              className="rounded-sm hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
            >
              خانه
            </Link>
          </li>
          <li aria-hidden="true">›</li>
          <li>
            <Link
              href="/store"
              className="rounded-sm hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
            >
              فروشگاه
            </Link>
          </li>
          {category.breadcrumbs.map((crumb, index) => {
            const isLast = index === category.breadcrumbs.length - 1;
            return (
              <li key={crumb.id} className="flex min-w-0 items-center gap-2">
                <span aria-hidden="true">›</span>
                {isLast ? (
                  <span aria-current="page" className="max-w-56 truncate">
                    {crumb.name}
                  </span>
                ) : (
                  <Link
                    href={`/store/${crumb.path}`}
                    className="max-w-56 truncate rounded-sm hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    {crumb.name}
                  </Link>
                )}
              </li>
            );
          })}
        </ol>
      </nav>
      <h1 className="min-w-0 text-lg font-extrabold tracking-tight md:text-[21px]">
        {category.active.name}
      </h1>
    </header>
  );
}
