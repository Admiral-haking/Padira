import Image from 'next/image';
import Link from 'next/link';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import { loadRootCategories } from '@/views/store/data';
import { generatePageMetadata } from '@/services/seo/metadataGenerator';
import SearchBox from '@/components/search';
import ProductCard from '@/components/product';
import RecentlyViewed from '@/components/product/recently-viewed';
import { loadNewest } from '@/views/home/components/loaders';
import StoreCategoryCircles from '@/views/store/components/StoreCategoryCircles';
import StoreGsapAnimations from '@/views/store/components/store-gsap-animations';
import { PADIRA_DEMO_CATALOG_ENABLED, PADIRA_DEMO_COPY } from '@/content/padira-demo-content';
import {
  DemoCategoryPreview,
  DemoProductPreview,
} from '@/views/home/components/demo-catalog-preview';

// Rendered per request because root categories come from MongoDB.
export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const { metadata } = await generatePageMetadata({
    slug: '/store',
    defaults: { canonical: '/store' },
  });
  return metadata;
}

type StoreCategory = Awaited<ReturnType<typeof loadRootCategories>>[number];
type StoreProduct = Awaited<ReturnType<typeof loadNewest>>[number];

function StoreSection({
  title,
  titleImageSrc,
  action,
  children,
}: {
  title: string;
  titleImageSrc?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="rounded-xl border bg-card p-4 md:p-5">
      <div className="mb-4 flex items-center justify-between gap-4 md:mb-5">
        <div className="flex min-w-0 items-center gap-3">
          <span aria-hidden="true" className="h-5 w-[3px] shrink-0 rounded-full bg-primary" />
          {titleImageSrc ? (
            <h2 className="m-0 leading-none">
              <Image
                src={titleImageSrc}
                alt={title}
                width={600}
                height={260}
                className="h-12 w-[min(50vw,210px)] object-contain object-right md:h-[60px] md:w-[250px]"
              />
            </h2>
          ) : (
            <h2 className="text-base font-extrabold md:text-lg">{title}</h2>
          )}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

function StoreIntro() {
  return (
    <section className="space-y-4 rounded-xl border bg-card p-4 md:space-y-5 md:p-5">
      <div>
        <h1 className="text-[19px] font-extrabold md:text-[23px]">
          {PADIRA_DEMO_COPY.store.title}
        </h1>
        <p className="mt-1 text-[13px] leading-6 text-muted-foreground md:text-sm">
          {PADIRA_DEMO_COPY.store.description}
        </p>
      </div>
      <div className="w-full md:max-w-[620px]">
        <SearchBox
          onSearchUrl="/search"
          suggest
          placeholder={PADIRA_DEMO_COPY.store.searchPlaceholder}
          containerClassName="max-w-none"
        />
      </div>
    </section>
  );
}

function NewestProducts({
  products,
  categories,
}: {
  products: StoreProduct[];
  categories: StoreCategory[];
}) {
  if (products.length === 0) return null;
  return (
    <StoreSection
      title={PADIRA_DEMO_COPY.sections.newest}
      titleImageSrc="/section-titles/padira-newest.svg"
      action={
        categories[0] ? (
          <Button asChild size="sm" variant="ghost" className="shrink-0 font-bold text-primary">
            <Link href={`/store/${categories[0].path}`}>مشاهدهٔ همه</Link>
          </Button>
        ) : null
      }
    >
      <div className="grid grid-cols-2 items-stretch gap-2 sm:grid-cols-3 sm:gap-3 md:grid-cols-4 md:gap-4">
        {products.map((product, index) => (
          <div key={product.id} data-store-animate="product-card" className="h-full">
            <ProductCard {...product} priorityImage={index < 2} />
          </div>
        ))}
      </div>
    </StoreSection>
  );
}

export default async function Page() {
  const [categories, newestProducts] = await Promise.all([
    loadRootCategories(),
    loadNewest().catch(() => []),
  ]);
  const visibleProducts = newestProducts.slice(0, 8);

  return (
    <main className="mx-auto w-full max-w-[1440px] space-y-4 px-3 py-4 sm:px-5 md:space-y-5 md:px-6 md:py-6">
      <StoreGsapAnimations />
      <StoreIntro />

      {categories.length > 0 ? (
        <StoreSection title={PADIRA_DEMO_COPY.sections.categories}>
          <StoreCategoryCircles items={categories} ariaLabel="دسته‌بندی‌های فروشگاه" home />
        </StoreSection>
      ) : PADIRA_DEMO_CATALOG_ENABLED ? (
        <DemoCategoryPreview />
      ) : null}

      {visibleProducts.length > 0 ? (
        <NewestProducts products={visibleProducts} categories={categories} />
      ) : PADIRA_DEMO_CATALOG_ENABLED ? (
        <DemoProductPreview />
      ) : null}
      <RecentlyViewed />

      {categories.length === 0 && !PADIRA_DEMO_CATALOG_ENABLED ? (
        <section className="flex flex-col items-center gap-2 rounded-xl border bg-card px-4 py-14 text-center">
          <h2 className="text-base font-extrabold">هنوز دسته‌بندی‌ای در فروشگاه فعال نشده است.</h2>
          <p className="text-sm text-muted-foreground">
            برای نمایش محصولات، ابتدا از پنل مدیریت دسته‌بندی ایجاد کنید.
          </p>
        </section>
      ) : null}
    </main>
  );
}
