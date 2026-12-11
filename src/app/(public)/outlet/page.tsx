import type { Metadata } from 'next';

import { Store } from 'lucide-react';
import Link from 'next/link';

import ProductCard from '@/components/product';
import SectionCard from '@/components/section-card';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { generatePageMetadata } from '@/services/seo/metadataGenerator';
import SectionLink from '@/views/home/components/section-link';
import { loadDiscount } from '@/views/home/components/loaders';

// Same reason as `/store`: this reads catalogue data from MongoDB at render time,
// which fails if the build tries to prerender it statically.
export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const { metadata } = await generatePageMetadata({
    slug: '/outlet',
    defaults: { canonical: '/outlet' },
  });
  return metadata;
}

export default async function Page() {
  const products = await loadDiscount().catch(() => []);

  return (
    <main className="mx-auto w-full max-w-[1440px] px-4 py-4 sm:px-6 sm:py-6">
      <div className="space-y-4">
        <header className="rounded-xl border border-border bg-card p-4 sm:p-5">
          <h1 className="text-xl font-extrabold md:text-2xl">پیشنهادهای ویژه قنادی</h1>
          <p className="mt-1 max-w-[720px] text-sm leading-7 text-muted-foreground">
            مواد اولیه و ابزارهای قنادی که امروز با قیمت بهتر عرضه می‌شوند، یک‌جا.
          </p>
        </header>

        {products.length > 0 ? (
          <SectionCard
            id="outlet-products"
            title="مواد و ابزار تخفیف‌دار"
            // The full, paginated set lives on the store listing — this page is
            // the campaign landing, so it shows the current batch and hands off
            // rather than reimplementing pagination over the same query.
            action={<SectionLink href="/store?sort=discount" label="همهٔ تخفیف‌ها" />}
          >
            <div className="grid grid-cols-2 items-stretch gap-3 sm:grid-cols-3 md:grid-cols-4 md:gap-4">
              {products.map((product, index) => (
                <div key={product.id} className="min-w-0">
                  <ProductCard {...product} priorityImage={index < 2} />
                </div>
              ))}
            </div>
          </SectionCard>
        ) : (
          <Card className="rounded-xl border-border bg-card shadow-none">
            <CardContent className="flex flex-col items-center gap-2 px-4 py-12 text-center">
              <h2 className="text-base font-bold">فعلاً کالای تخفیف‌داری موجود نیست.</h2>
              <p className="text-sm text-muted-foreground">
                به‌زودی سر بزنید — تخفیف‌ها همین‌جا نمایش داده می‌شوند.
              </p>
              <Button asChild size="lg" className="mt-2 rounded-xl">
                <Link href="/store">
                  <Store aria-hidden="true" className="size-4" />
                  مشاهده همه محصولات
                </Link>
              </Button>
            </CardContent>
          </Card>
        )}
      </div>
    </main>
  );
}
