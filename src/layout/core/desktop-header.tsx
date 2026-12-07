import { Box, Container } from '@mui/material';

import { loadCategoryTree, loadSlides, loadTopBrands } from '@/lib/cache';
import { showsOnDesktop } from '@/content/slide-placements';
import {
  SHELL_BREAKPOINT,
  SHELL_HEADER_Z_INDEX,
  shellIconButtonSx,
  shellSurfaceSx,
} from '@/theme/shell-tokens';
import HeaderNavRow from './header-nav-row';
import HeaderPrimaryRow from './header-primary-row';

/**
 * Desktop header — two rows, theme-driven.
 *
 * Replaces a single 83px row that hardcoded a near-black gradient and
 * `common.white` text, so it stayed dark on a light page and could not respond to
 * the colour scheme at all. Everything now reads from the theme, which is what
 * lets the shell match the redesigned product and store pages.
 */
export default async function HeaderDesktop() {
  const [categories, brands, slides] = await Promise.all([
    loadCategoryTree(),
    loadTopBrands(),
    loadSlides(),
  ]);
  const searchSlide = slides.find((slide) => showsOnDesktop(slide.device));
  const searchSlideMedia = searchSlide
    ? searchSlide.mediaDesktopId || searchSlide.mediaId || searchSlide.mediaMobileId
    : null;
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
        display: { xs: 'none', [SHELL_BREAKPOINT]: 'block' },
        position: 'relative',
        zIndex: SHELL_HEADER_Z_INDEX,
        ...shellSurfaceSx,
        borderBottom: '1px solid',
        borderColor: 'divider',
        '& a': { color: 'inherit', textDecoration: 'none' },
        '& .MuiIconButton-root': shellIconButtonSx,
      }}
    >
      {/* No rule between the two rows: the header is one white block, and its
          only edge is the hairline underneath it. An inner divider cut the
          block in half and made the nav row look like a separate toolbar. */}
      <Container
        maxWidth={false}
        sx={{
          maxWidth: '1440px',
          px: 2,
          pt: 1,
          pb: 0.25,
          display: 'flex',
          flexDirection: 'column',
          gap: 1,
        }}
      >
        <HeaderPrimaryRow searchPromo={searchPromo} />
        <HeaderNavRow
          categories={JSON.parse(JSON.stringify(categories as never))}
          brands={brands}
        />
      </Container>
    </Box>
  );
}
