'use client';
import Link from 'next/link';
import { Box, Container, IconButton, Skeleton, Stack } from '@mui/material';
import { FALLBACK_SRC, DESKTOP_BREAKPOINT } from './instagram-banner.client';

import type { useInstagramBannerCarouselController } from './instagram-banner.client.instagram-banner-carousel-controller';

type Model = ReturnType<typeof useInstagramBannerCarouselController>;

export const HOME_BANNER_FRAME_SX = {
  position: 'relative',
  width: '100%',
  aspectRatio: { xs: '16 / 7', sm: '16 / 5', md: '16 / 4.5' },
  minHeight: { xs: 140, sm: 160, md: 200 },
  maxHeight: { xs: 210, sm: 250, md: 300 },
  borderRadius: { xs: 0, sm: 1.5 },
  overflow: 'hidden',
  bgcolor: 'background.default',
} as const;

const ARROW_SX = {
  position: 'absolute',
  top: '50%',
  transform: 'translateY(-50%)',
  zIndex: 2,
  width: 34,
  height: 34,
  color: 'text.primary',
  bgcolor: 'rgba(var(--mui-palette-background-paperChannel) / 0.75)',
  border: '1px solid',
  borderColor: 'divider',
  '&:hover': { bgcolor: 'background.paper' },
} as const;

export function renderInstagramBannerCarousel(model: Model) {
  const {
    isLoading,
    index,
    setIndex,
    items,
    active,
    common,
    desktopSrcSet,
    mobileSrcSet,
    rest,
    href,
    hasDots,
  } = model;
  return (
    <Box sx={{ width: '100%', py: 0.75 }}>
      <Container maxWidth="lg" sx={{ px: { xs: 0, sm: 2 } }}>
        <Box
          sx={{
            width: '100%',
            position: 'relative',
            minHeight: {
              xs: 'min(210px, max(140px, 43.75vw))',
              sm: 'min(250px, max(160px, 31.25vw))',
              md: 200,
            },
          }}
        >
          <Link href={href} style={{ textDecoration: 'none', display: 'block', width: '100%' }}>
            <Box sx={HOME_BANNER_FRAME_SX}>
              <picture>
                <source media={DESKTOP_BREAKPOINT} srcSet={desktopSrcSet} />
                <source media="(max-width: 899px)" srcSet={mobileSrcSet} />
                <img
                  {...rest}
                  alt={common.alt}
                  loading="eager"
                  fetchPriority="high"
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'contain',
                    display: 'block',
                    backgroundColor: 'transparent',
                  }}
                />
              </picture>

              {!active && !isLoading && (
                <Box
                  component="img"
                  src={FALLBACK_SRC}
                  alt="home-banner"
                  sx={{
                    position: 'absolute',
                    inset: 0,
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                  }}
                />
              )}

              {isLoading && !active && (
                <Skeleton
                  variant="rectangular"
                  sx={{
                    position: 'absolute',
                    inset: 0,
                    bgcolor: 'rgba(var(--mui-palette-common-backgroundChannel) / 0.2)',
                  }}
                />
              )}
            </Box>
          </Link>

          {hasDots && (
            <Stack
              direction="row"
              spacing={0.75}
              sx={{
                position: 'absolute',
                bottom: 10,
                left: '50%',
                transform: 'translateX(-50%)',
                zIndex: 2,
                px: 1,
                py: 0.5,
                borderRadius: 99,
                bgcolor: 'rgba(var(--mui-palette-background-paperChannel) / 0.78)',
              }}
            >
              {items.map((item, idx) => (
                <Box
                  key={item.id}
                  component="button"
                  type="button"
                  aria-label={`نمایش اسلاید ${idx + 1}`}
                  aria-current={idx === index}
                  onClick={() => setIndex(idx)}
                  sx={{
                    width: idx === index ? 18 : 8,
                    height: 8,
                    minWidth: 8,
                    p: 0,
                    border: 0,
                    borderRadius: 99,
                    bgcolor: idx === index ? 'secondary.main' : 'text.secondary',
                    opacity: idx === index ? 1 : 0.45,
                    cursor: 'pointer',
                    transition: 'width 200ms ease, opacity 150ms ease',
                    '&:focus-visible': { outline: '2px solid', outlineColor: 'secondary.main' },
                  }}
                />
              ))}
            </Stack>
          )}

          {items.length > 1 && (
            <>
              <IconButton
                aria-label="اسلاید قبلی"
                size="small"
                onClick={() => setIndex((prev) => (prev === 0 ? items.length - 1 : prev - 1))}
                sx={{ ...ARROW_SX, right: { xs: 8, sm: 14 } }}
              >
                <svg xmlns="http://www.w3.org/2000/svg" width={20} height={20} viewBox="0 0 16 16">
                  <path
                    fill="currentColor"
                    fillRule="evenodd"
                    d="M12 8a.5.5 0 0 1-.5.5H5.707l2.147 2.146a.5.5 0 0 1-.708.708l-3-3a.5.5 0 0 1 0-.708l3-3a.5.5 0 1 1 .708.708L5.707 7.5H11.5a.5.5 0 0 1 .5.5"
                  ></path>
                </svg>
              </IconButton>

              <IconButton
                aria-label="اسلاید بعدی"
                size="small"
                onClick={() => setIndex((prev) => (prev + 1) % items.length)}
                sx={{ ...ARROW_SX, left: { xs: 8, sm: 14 } }}
              >
                <svg xmlns="http://www.w3.org/2000/svg" width={20} height={20} viewBox="0 0 16 16">
                  <path
                    fill="currentColor"
                    fillRule="evenodd"
                    d="M4 8a.5.5 0 0 1 .5-.5h5.793L8.146 5.354a.5.5 0 1 1 .708-.708l3 3a.5.5 0 0 1 0 .708l-3 3a.5.5 0 0 1-.708-.708L10.293 8.5H4.5A.5.5 0 0 1 4 8"
                  ></path>
                </svg>
              </IconButton>
            </>
          )}
        </Box>
      </Container>
    </Box>
  );
}
