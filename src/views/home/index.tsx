'use server';

import { Box, Container, Grid, Skeleton, Stack } from '@mui/material';
import { Suspense } from 'react';

import LazyMount from '@/components/lazy-mount';
import RecentlyViewed from '@/components/product/recently-viewed';
import { Welcome } from '@/components/welcome';
import { loadCategoryTree, loadSiteConfig, loadSiteInfo, loadSlides } from '@/lib/cache';
import { surfaceCardSx, SURFACE_SECTION_GAP } from '@/theme/surface-tokens';
import BlogRail from './components/blog-rail';
import Brands from './components/brands';
import Benefits from './components/benefits';
import Categories from './components/categories';
import ConfigurableBanner from './components/configurable-banner';
import DiscountProducts from './components/discount';
import HeroSlider from './components/hero-slider';
import { showsOnDesktop, showsOnMobile } from '@/content/slide-placements';
import HomeIntro from './components/home-intro';
import NewestProducts from './components/newest';
import PopularProducts from './components/popular';
import { buildProductTabs } from './components/product-tabs';

/**
 * Skeletons mirror the real section card, so the reserved space matches what
 * lands in it. A skeleton with different chrome is a layout shift waiting to
 * happen.
 */
function SectionSkeleton({ rows = 1 }: { rows?: number }) {
  return (
    <Box sx={{ ...surfaceCardSx, p: { xs: 2, md: 2.5 } }}>
      <Skeleton variant="text" width={180} height={28} sx={{ mb: 2 }} />
      <Grid container spacing={{ xs: 1.25, sm: 1.5, md: 2 }}>
        {Array.from({ length: rows * 4 }).map((_, index) => (
          <Grid key={index} size={{ xs: 6, sm: 4, md: 3 }}>
            <Skeleton variant="rounded" height={280} />
          </Grid>
        ))}
      </Grid>
    </Box>
  );
}

function CategoriesSkeleton() {
  return (
    <Box sx={{ ...surfaceCardSx, p: { xs: 2, md: 2.5 } }}>
      <Skeleton variant="text" width={200} height={28} sx={{ mb: 2 }} />
      <Stack direction="row" gap={1}>
        {Array.from({ length: 8 }).map((_, index) => (
          <Stack key={index} alignItems="center" spacing={1} sx={{ flex: '0 0 auto' }}>
            <Skeleton variant="rounded" width={96} height={96} sx={{ borderRadius: 1 }} />
            <Skeleton variant="text" width={56} height={16} />
          </Stack>
        ))}
      </Stack>
    </Box>
  );
}

function readCustomData(source: unknown): Record<string, unknown> {
  return source && typeof source === 'object' ? (source as Record<string, unknown>) : {};
}

export default async function HomeView({ showWelcome = false }: { showWelcome?: boolean }) {
  // Category tabs are resolved once here and shared by every tabbed section, so
  // the tree is fetched a single time and — importantly — outside the streamed
  // Suspense boundaries those sections render in.
  const [siteInfo, siteConfig, categories, bannerSlides] = await Promise.all([
    loadSiteInfo(),
    loadSiteConfig(),
    loadCategoryTree(),
    loadSlides('home-banner'),
  ]);
  const productTabs = buildProductTabs(categories as never);
  const customData = {
    ...readCustomData(siteInfo?.customData),
    ...readCustomData(siteConfig && 'customData' in siteConfig ? siteConfig.customData : undefined),
    ...readCustomData(siteConfig?.values),
  };
  const homeBannerEnabled = customData.homeBannerEnabled !== false;
  // A slide placed in `home-banner` wins; the legacy `homeBanner*` settings stay
  // as the fallback so shops that configured the banner before the slides admin
  // existed keep showing it while they migrate.
  const desktopBannerSlide = bannerSlides.find((slide) => showsOnDesktop(slide.device));
  const mobileBannerSlide = bannerSlides.find((slide) => showsOnMobile(slide.device));
  const homeBannerImageUrl = !homeBannerEnabled
    ? undefined
    : desktopBannerSlide?.mediaDesktopId
      ? // Same trap as the hero: without `?type=original` the media route hands
        // back `thumbId`, a 320x320 centre crop, for a 2400x600 banner.
        `/api/media/${desktopBannerSlide.mediaDesktopId}?type=original`
      : bannerSlides.length
        ? undefined
        : typeof customData.homeBannerImageUrl === 'string'
          ? customData.homeBannerImageUrl
          : undefined;
  const homeBannerMobileImageUrl = !homeBannerEnabled
    ? undefined
    : mobileBannerSlide?.mediaMobileId
      ? `/api/media/${mobileBannerSlide.mediaMobileId}?type=original`
      : bannerSlides.length
        ? undefined
        : typeof customData.homeBannerMobileImageUrl === 'string'
          ? customData.homeBannerMobileImageUrl
          : undefined;
  const homeBannerHref =
    bannerSlides.length === 0 && typeof customData.homeBannerHref === 'string'
      ? customData.homeBannerHref
      : undefined;
  const homeBannerAlt =
    typeof customData.homeBannerAlt === 'string' ? customData.homeBannerAlt : undefined;
  const homeBannerDesktopSlides = bannerSlides
    .filter((slide) => showsOnDesktop(slide.device) && slide.mediaDesktopId)
    .map((slide) => ({
      id: slide.id,
      src: `/api/media/${slide.mediaDesktopId}?type=original`,
      href: slide.href,
    }));
  const homeBannerMobileSlides = bannerSlides
    .filter((slide) => showsOnMobile(slide.device) && slide.mediaMobileId)
    .map((slide) => ({
      id: slide.id,
      src: `/api/media/${slide.mediaMobileId}?type=original`,
      href: slide.href,
    }));

  return (
    <Container
      maxWidth="xl"
      sx={{
        py: { xs: 0, md: 2, lg: 2.5 },
        px: { xs: 1.5, sm: 2, md: 3 },
        maxWidth: '1440px !important',
      }}
    >
      {/*
        One container and one gap for the whole page. Each section used to bring
        its own `Container` (at three different maxWidths) and its own vertical
        margin, so headings started at three different left edges and the
        spacing between sections was never twice the same.
      */}
      {/*
        Section order mirrors the reference storefront: hero, categories, deals,
        best-sellers, newest, brands, blog, then the prose block. The intro text
        used to open the page, which pushed every product below the fold — it now
        closes it, where a shop's SEO copy usually sits.
      */}
      <Stack gap={SURFACE_SECTION_GAP}>
        <Suspense fallback={null}>
          <HeroSlider />
        </Suspense>

        <Benefits />

        <Suspense fallback={<CategoriesSkeleton />}>
          {siteInfo ? <Categories siteInfo={siteInfo} /> : null}
        </Suspense>

        {/* Below-the-fold carousels defer hydration until scrolled near, so their
            JS doesn't block the main thread on load. */}
        <LazyMount minHeight={{ xs: 430, md: 400 }}>
          <Suspense fallback={<SectionSkeleton />}>
            <DiscountProducts />
          </Suspense>
        </LazyMount>

        {/* No `Suspense` around the tabbed sections. Their client subtree never
            got revealed from the streamed boundary — the placeholder stayed
            `hidden` and nothing inside it hydrated, so the tabs were dead. They
            read from cached loaders, so awaiting them inline is cheap. */}
        <LazyMount minHeight={{ xs: 430, md: 400 }}>
          <PopularProducts tabs={productTabs} />
        </LazyMount>

        {/* Keep the shell and above-the-fold content independent from the
            product/offer query.  A slow Mongo/marketplace-offer read must not
            hold the whole homepage response hostage. */}
        <Suspense fallback={<SectionSkeleton />}>
          <NewestProducts tabs={productTabs} />
        </Suspense>

        <LazyMount minHeight={{ xs: 220, md: 200 }}>
          <Suspense fallback={null}>
            <Brands />
          </Suspense>
        </LazyMount>

        <LazyMount minHeight={{ xs: 320, md: 340 }}>
          <Suspense fallback={null}>
            <BlogRail />
          </Suspense>
        </LazyMount>

        <RecentlyViewed />

        {homeBannerEnabled ? (
          <LazyMount minHeight={{ xs: 160, md: 220 }}>
            <ConfigurableBanner
              imageUrl={homeBannerImageUrl}
              mobileImageUrl={homeBannerMobileImageUrl}
              href={homeBannerHref}
              desktopHref={desktopBannerSlide?.href}
              mobileHref={mobileBannerSlide?.href}
              alt={homeBannerAlt}
              strictDeviceArtwork={bannerSlides.length > 0}
              desktopSlides={homeBannerDesktopSlides}
              mobileSlides={homeBannerMobileSlides}
            />
          </LazyMount>
        ) : null}

        {siteInfo ? (
          <HomeIntro
            appName={siteInfo.appName || 'فروشگاه'}
            tagline={siteInfo.description || siteInfo.bio || undefined}
          />
        ) : null}

        {showWelcome ? (
          <Suspense>
            <Welcome />
          </Suspense>
        ) : null}
      </Stack>
    </Container>
  );
}
