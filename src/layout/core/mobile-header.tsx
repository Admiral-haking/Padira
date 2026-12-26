import StorefrontSearch from '@/components/search/storefront-search';
import Logo from '@/components/logo';
import { loadSlides } from '@/lib/cache';
import { showsOnMobile } from '@/content/slide-placements';

/**
 * Compact header keeps the Padira identity visible next to search.
 *
 * Two changes beyond colour: it now appears below `md` instead of below `lg`, so
 * a 900-1200px tablet gets the full desktop header it has room for; and the
 * button count dropped from five to four (compare and theme moved into the menu
 * drawer) so each remaining target can reach 44px on a 375px screen.
 */
export default async function HeaderMobile() {
  const slides = await loadSlides();
  const searchSlide = slides.find((slide) => showsOnMobile(slide.device));
  const searchSlideMedia = searchSlide ? searchSlide.mediaMobileId || searchSlide.mediaId : null;
  const searchPromo = searchSlideMedia
    ? {
        src: `/api/media/${String(searchSlideMedia)}?type=original`,
        href: searchSlide?.href || '/store',
        alt: 'پیشنهاد ویژه پادیرا',
      }
    : undefined;

  return (
    <header className="sticky top-[var(--top-promo-height,0px)] z-[1100] box-border flex h-14 min-h-14 items-center gap-2 border-b border-border bg-background px-3 py-1.5 text-foreground min-[1200px]:hidden">
      <Logo size={32} showName />
      <div className="min-w-0 flex-1">
        <StorefrontSearch placeholder="جست‌وجو در پادیرا..." promo={searchPromo} />
      </div>
    </header>
  );
}
