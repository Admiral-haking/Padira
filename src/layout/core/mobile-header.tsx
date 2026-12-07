import { Box } from '@mui/material';
import StorefrontSearch from '@/components/search/storefront-search';
import { loadSlides } from '@/lib/cache';
import { showsOnMobile } from '@/content/slide-placements';
import {
  SHELL_BREAKPOINT,
  SHELL_HEADER_MOBILE,
  SHELL_HEADER_Z_INDEX,
  shellSurfaceSx,
} from '@/theme/shell-tokens';

/**
 * Compact header, theme-driven.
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
    <Box
      component="header"
      sx={{
        display: { xs: 'block', [SHELL_BREAKPOINT]: 'none' },
        position: 'sticky',
        top: 'var(--top-promo-height, 0px)',
        zIndex: SHELL_HEADER_Z_INDEX,
        ...shellSurfaceSx,
        borderBottom: '1px solid',
        borderColor: 'divider',
        px: 1.5,
        py: 0.75,
        height: SHELL_HEADER_MOBILE,
        minHeight: SHELL_HEADER_MOBILE,
        boxSizing: 'border-box',
      }}
    >
      <StorefrontSearch placeholder="جست‌وجو در پادیرا..." promo={searchPromo} />
    </Box>
  );
}
