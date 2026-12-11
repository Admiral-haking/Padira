'use server';

import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';

import OptimizedImage from '@/components/image';
import SectionCard from '@/components/section-card';
import { loadTopBrands } from '@/lib/cache';

/**
 * Popular brands, as a centred grid of square tiles.
 *
 * Was a horizontal scroll rail of typographic tiles. Two things changed: brands
 * can now carry a logo (see the `Brand` model), and a grid shows the whole set at
 * once instead of hiding most of it behind a scroll a lot of visitors never try.
 *
 * A brand with no artwork still renders — its name is set large on the neutral
 * well instead — so the section never shows a hole while logos are being added.
 *
 * Tiles link to a search rather than a brand page, because no such route exists;
 * the search index already matches on the product's brand field.
 */
export default async function Brands() {
  const brands = await loadTopBrands();
  if (brands.length === 0) return null;

  return (
    <SectionCard id="home-brands" title="برندهای برتر">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6">
        {brands.map((brand) => (
          <Link
            key={brand.name}
            href={`/search?q=${encodeURIComponent(brand.name)}`}
            className="group flex min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-card text-card-foreground no-underline transition-colors hover:border-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <div className="relative grid aspect-[1.6/1] w-full place-items-center bg-muted px-4">
              {brand.mediaId ? (
                <OptimizedImage
                  src={`/api/media/${brand.mediaId}`}
                  alt={brand.name}
                  fill
                  sizes="(max-width: 600px) 45vw, (max-width: 1200px) 23vw, 190px"
                  style={{ objectFit: 'contain', padding: '12%' }}
                />
              ) : (
                <span
                  title={brand.name}
                  className="line-clamp-2 text-center text-[15px] font-bold leading-snug text-foreground md:text-lg"
                >
                  {brand.name}
                </span>
              )}
            </div>

            <span className="flex min-h-[34px] items-center justify-center gap-0.5 text-[11px] font-semibold text-foreground md:text-xs">
              مشاهده محصولات
              <ArrowLeft aria-hidden="true" className="size-[18px]" />
            </span>
          </Link>
        ))}
      </div>
    </SectionCard>
  );
}
