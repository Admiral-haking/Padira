'use server';

import { Box, Divider } from '@mui/material';
import { Suspense } from 'react';
import HeaderDesktop from './core/desktop-header';
import HeaderMobile from './core/mobile-header';
import MobileBottomNav from './core/mobile-bottom-nav';
import TopPromoSticker from './components/top-promo-sticker';
import Footer from './core/footer';
import { loadSiteInfo, loadSlides } from '@/lib/cache';
import LazyMount from '@/components/lazy-mount';
import BackToTop from '@/components/back-to-top';
import { showsOnDesktop, showsOnMobile } from '@/content/slide-placements';
import {
  SHELL_HEADER_DESKTOP_TOTAL,
  SHELL_HEADER_MOBILE,
  SHELL_HEADER_Z_INDEX,
} from '@/theme/shell-tokens';
import { StorefrontHeader } from '@/components/storefront/storefront-primitives';

function readCustomData(source: unknown): Record<string, unknown> {
  return source && typeof source === 'object' ? (source as Record<string, unknown>) : {};
}

function readString(source: Record<string, unknown>, key: string): string | undefined {
  const value = source[key];
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

export default async function Layout({ children }: ChildrenProps) {
  const [siteInfo, promoSlides] = await Promise.all([loadSiteInfo(), loadSlides('top-promo')]);
  const customData = readCustomData(siteInfo?.customData);

  // Slides win, site settings are the fallback.
  //
  // The strip used to be configured only through `topPromo*` in site settings.
  // Those keys still work, so a shop that already has one set keeps showing it
  // and can move to the slides admin whenever it likes — switching outright
  // would have blanked the strip on every site that had configured it.
  const desktopPromoSlide = promoSlides.find((slide) => showsOnDesktop(slide.device));
  const mobilePromoSlide = promoSlides.find((slide) => showsOnMobile(slide.device));
  const desktopPromoSlides = promoSlides
    .filter((slide) => showsOnDesktop(slide.device) && slide.mediaDesktopId)
    .map((slide) => ({
      id: slide.id,
      src: `/api/media/${slide.mediaDesktopId}?type=original`,
      href: slide.href,
    }));
  const mobilePromoSlides = promoSlides
    .filter((slide) => showsOnMobile(slide.device) && slide.mediaMobileId)
    .map((slide) => ({
      id: slide.id,
      src: `/api/media/${slide.mediaMobileId}?type=original`,
      href: slide.href,
    }));
  const topPromo = {
    // Anything other than an explicit `false` counts as enabled, matching the
    // admin form and the home banner's gate.
    enabled: customData.topPromoEnabled !== false,
    imageUrl: desktopPromoSlide?.mediaDesktopId
      ? `/api/media/${desktopPromoSlide.mediaDesktopId}?type=original`
      : promoSlides.length
        ? undefined
        : readString(customData, 'topPromoImageUrl'),
    mobileImageUrl: mobilePromoSlide?.mediaMobileId
      ? `/api/media/${mobilePromoSlide.mediaMobileId}?type=original`
      : promoSlides.length
        ? undefined
        : readString(customData, 'topPromoMobileImageUrl'),
    strictDeviceArtwork: promoSlides.length > 0,
    desktopSlides: desktopPromoSlides,
    mobileSlides: mobilePromoSlides,
    href: promoSlides.length ? undefined : readString(customData, 'topPromoHref'),
    desktopHref: desktopPromoSlide?.href,
    mobileHref: mobilePromoSlide?.href,
    alt: readString(customData, 'topPromoAlt'),
    messages: [
      readString(customData, 'topPromoText1'),
      readString(customData, 'topPromoText2'),
      readString(customData, 'topPromoText3'),
    ].filter((message): message is string => Boolean(message)),
    textStyle: readString(customData, 'topPromoTextStyle'),
    background: readString(customData, 'topPromoBackground'),
  };

  return (
    <Box
      sx={{
        width: '100%',
        // Default to zero and opt *in* when the strip is actually on screen. The
        // old contract defaulted to 40px and subtracted when the strip reported
        // itself hidden, which meant a dismissed strip had to successfully
        // collapse its own box — and when it didn't, every page kept a 40px gap
        // above the header. Now a dismissed strip simply unmounts.
        '--top-promo-height': '0px',
        '&:has(#top-promo-sticker[data-visible="true"])': {
          '--top-promo-height': { xs: '32px', lg: '40px' },
        },
      }}
    >
      <TopPromoSticker config={topPromo} />
      <StorefrontHeader>
        <Box
          sx={{
            minHeight: { xs: SHELL_HEADER_MOBILE, lg: SHELL_HEADER_DESKTOP_TOTAL },
            position: 'relative',
            zIndex: SHELL_HEADER_Z_INDEX,
          }}
        >
          <Suspense fallback={null}>
            <HeaderDesktop />
            <HeaderMobile />
          </Suspense>
        </Box>
      </StorefrontHeader>
      <Box
        sx={{
          position: 'relative',
          display: 'block',
          pb: { xs: 'calc(56px + env(safe-area-inset-bottom))', lg: 0 },
        }}
        component="main"
      >
        {children}
        <Divider sx={{ mt: 5, mb: 0, borderColor: 'divider' }} />
        <LazyMount minHeight={{ xs: 320, md: 280 }}>
          <Footer />
        </LazyMount>
        {/* Layout-level so every long page gets it without opting in. */}
        <BackToTop />
        <MobileBottomNav />
      </Box>
    </Box>
  );
}
