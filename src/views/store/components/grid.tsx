'use server';

import Link from 'next/link';
import { Button } from '@/components/ui/button';

import StoreProductGridClient from './grid-client';
import StoreResultsToolbar from './StoreResultsToolbar';
import { loadStoreProducts } from './product-loader';
import type { RawSearchParams } from './search-params';
import type { StoreCategoryContext } from '../data';
import StoreSubcategoryRow from './StoreSubcategoryRow';
import { PADIRA_FALLBACK_ASSETS } from '@/content/padira-demo-content';

function serializeSearchParams(
  searchParams: RawSearchParams,
  extras: Record<string, string | string[] | undefined> = {},
): string {
  const params = new URLSearchParams();
  Object.entries(searchParams).forEach(([key, value]) => {
    if (key === 'page' || key === 'add') {
      return;
    }
    if (value === undefined) {
      return;
    }
    const values = Array.isArray(value) ? value : [value];
    values
      .map((entry) => `${entry}`.trim())
      .filter((entry) => entry.length > 0)
      .forEach((entry) => params.append(key, entry));
  });
  Object.entries(extras).forEach(([key, value]) => {
    if (value === undefined) {
      return;
    }
    params.delete(key);
    if (Array.isArray(value)) {
      value
        .map((entry) => `${entry}`.trim())
        .filter((entry) => entry.length > 0)
        .forEach((entry) => params.append(key, entry));
      return;
    }
    params.set(key, value);
  });
  return params.toString();
}

export default async function StoreProductGrid({
  searchParams,
  category,
}: {
  searchParams: RawSearchParams;
  category: StoreCategoryContext;
}) {
  const productTypeIds = category.productTypeIds;

  const context = {
    activeCategoryId: category.active.id,
    productTypeIds,
  };

  const { products, total, pages, currentPage } = await loadStoreProducts(searchParams, context);

  if (products.length === 0) {
    // Any query param other than pagination means the shopper narrowed the list
    // (size, price, sort…). An empty result is then almost always over-filtering,
    // so offer a one-tap way back to the full category instead of a dead end.
    const hasActiveFilters = Object.keys(searchParams).some((key) => key !== 'page');
    const categoryPath = category.active.path;
    return (
      <div className="space-y-4 md:space-y-5">
        <StoreSubcategoryRow category={category} />

        {/*
          The applied-filter chips belong here too. An over-filtered result is
          exactly when the shopper needs to see — and undo — one specific filter;
          the earlier version returned before the toolbar, so the chips vanished
          at the only moment they mattered.
        */}
        <div className="min-w-0">
          <StoreResultsToolbar
            total={0}
            attributes={category.filterAttributes}
            searchParams={searchParams}
          />
          <section className="flex flex-col items-center gap-4 rounded-xl border bg-card px-4 py-14 text-center">
            <img
              src={PADIRA_FALLBACK_ASSETS.tools}
              alt=""
              aria-hidden="true"
              className="w-[170px] max-w-[65%]"
            />
            <h2 className="text-base font-bold text-muted-foreground">محصولی یافت نشد</h2>
            <p className="max-w-lg text-sm leading-6 text-muted-foreground">
              {hasActiveFilters
                ? 'با فیلترهای انتخابی محصولی موجود نیست؛ فیلترها را بردارید تا همه محصولات نمایش داده شوند.'
                : 'به‌زودی محصولات این بخش تکمیل می‌شوند.'}
            </p>
            <Button asChild className="min-h-11 rounded-lg font-bold">
              <Link href={hasActiveFilters && categoryPath ? `/store/${categoryPath}` : '/store'}>
                {hasActiveFilters ? 'حذف فیلترها' : 'مشاهده همه محصولات'}
              </Link>
            </Button>
          </section>
        </div>
      </div>
    );
  }

  const initialQueryString = serializeSearchParams(searchParams, {
    categoryId: category.active.id,
    productTypeId: productTypeIds,
  });

  return (
    <div className="space-y-4 md:space-y-5">
      <StoreSubcategoryRow category={category} />
      <div>
        <StoreResultsToolbar
          total={total}
          attributes={category.filterAttributes}
          searchParams={searchParams}
        />
        <StoreProductGridClient
          initialProducts={products}
          initialPage={currentPage}
          totalPages={pages}
          initialQueryString={initialQueryString}
        />
      </div>
    </div>
  );
}
