'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { Box, IconButton, Stack, Tooltip } from '@mui/material';
import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded';
import ArrowForwardRoundedIcon from '@mui/icons-material/ArrowForwardRounded';
import PauseRoundedIcon from '@mui/icons-material/PauseRounded';
import PlayArrowRoundedIcon from '@mui/icons-material/PlayArrowRounded';
import { PADIRA_FALLBACK_ASSETS } from '@/content/padira-demo-content';

export type ConfigurableBannerSlide = { id: string; src: string; href?: string };

type ConfigurableBannerProps = {
  imageUrl?: string;
  mobileImageUrl?: string;
  href?: string;
  desktopHref?: string;
  mobileHref?: string;
  alt?: string;
  strictDeviceArtwork?: boolean;
  desktopSlides?: ConfigurableBannerSlide[];
  mobileSlides?: ConfigurableBannerSlide[];
};

// پوستر پیش‌فرض هماهنگ با پالت سایت؛ وقتی ادمین بنری تنظیم نکرده یا تصویرش
// خراب است به‌جای حذف کل بخش نمایش داده می‌شود.
const FALLBACK_POSTER = PADIRA_FALLBACK_ASSETS.promo;

export default function ConfigurableBanner({
  imageUrl,
  mobileImageUrl,
  href,
  desktopHref,
  mobileHref,
  alt,
  strictDeviceArtwork = false,
  desktopSlides = [],
  mobileSlides = [],
}: ConfigurableBannerProps) {
  const [desktopFailed, setDesktopFailed] = useState(false);
  const [mobileFailed, setMobileFailed] = useState(false);
  const [desktopIndex, setDesktopIndex] = useState(0);
  const [mobileIndex, setMobileIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [pageVisible, setPageVisible] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [failedSlideIds, setFailedSlideIds] = useState<Set<string>>(() => new Set());
  const usableDesktopSlides = useMemo(
    () => desktopSlides.filter((slide) => !failedSlideIds.has(`desktop:${slide.id}`)),
    [desktopSlides, failedSlideIds],
  );
  const usableMobileSlides = useMemo(
    () => mobileSlides.filter((slide) => !failedSlideIds.has(`mobile:${slide.id}`)),
    [mobileSlides, failedSlideIds],
  );

  useEffect(() => {
    const sync = () => setPageVisible(document.visibilityState === 'visible');
    sync();
    document.addEventListener('visibilitychange', sync);
    return () => document.removeEventListener('visibilitychange', sync);
  }, []);

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReducedMotion(media.matches);
    sync();
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    if (paused || !pageVisible || reducedMotion) return;
    if (usableDesktopSlides.length < 2 && usableMobileSlides.length < 2) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setInterval(() => {
      if (usableDesktopSlides.length > 1) {
        setDesktopIndex((index) => (index + 1) % usableDesktopSlides.length);
      }
      if (usableMobileSlides.length > 1) {
        setMobileIndex((index) => (index + 1) % usableMobileSlides.length);
      }
    }, 6500);
    return () => window.clearInterval(timer);
  }, [pageVisible, paused, reducedMotion, usableDesktopSlides.length, usableMobileSlides.length]);

  const moveSlide = (direction: 1 | -1, mobile: boolean) => {
    const slides = mobile ? usableMobileSlides : usableDesktopSlides;
    const setter = mobile ? setMobileIndex : setDesktopIndex;
    if (slides.length < 2) return;
    setter((current) => (current + direction + slides.length) % slides.length);
  };

  useEffect(() => {
    if (desktopIndex >= usableDesktopSlides.length) setDesktopIndex(0);
    if (mobileIndex >= usableMobileSlides.length) setMobileIndex(0);
  }, [desktopIndex, mobileIndex, usableDesktopSlides.length, usableMobileSlides.length]);
  const rawImageUrl = imageUrl?.trim();
  const rawMobileImageUrl = mobileImageUrl?.trim();
  // `?type=original` matters: a bare `/api/media/<id>` resolves to `thumbId`,
  // which is a 320x320 `fit: 'cover'` crop — a wide banner would arrive with its
  // sides cut off and then be stretched across the full width of the page.
  const cleanImageUrl =
    rawImageUrl && /^[0-9a-fA-F]{24}$/.test(rawImageUrl)
      ? `/api/media/${rawImageUrl}?type=original`
      : rawImageUrl;
  const cleanMobileImageUrl =
    rawMobileImageUrl && /^[0-9a-fA-F]{24}$/.test(rawMobileImageUrl)
      ? `/api/media/${rawMobileImageUrl}?type=original`
      : rawMobileImageUrl;
  const activeDesktopSlide = usableDesktopSlides[desktopIndex];
  const activeMobileSlide = usableMobileSlides[mobileIndex];
  const desktopSrc =
    activeDesktopSlide?.src ||
    (desktopFailed
      ? FALLBACK_POSTER
      : cleanImageUrl ||
        (strictDeviceArtwork ? undefined : cleanMobileImageUrl) ||
        FALLBACK_POSTER);
  const mobileSrc =
    activeMobileSlide?.src ||
    (mobileFailed
      ? FALLBACK_POSTER
      : cleanMobileImageUrl ||
        (strictDeviceArtwork ? undefined : cleanImageUrl) ||
        FALLBACK_POSTER);

  const cleanHref = href?.trim() || '/store';
  const cleanDesktopHref = activeDesktopSlide?.href?.trim() || desktopHref?.trim() || cleanHref;
  const cleanMobileHref = activeMobileSlide?.href?.trim() || mobileHref?.trim() || cleanHref;
  const imageAlt = alt?.trim() || 'بنر فروشگاه';

  return (
    <Box
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
    >
      <Box
        sx={{
          position: 'relative',
          overflow: 'hidden',
          width: '100%',
          aspectRatio: { xs: '2 / 1', md: '4 / 1' },
          borderRadius: 1.5,
          bgcolor: 'grey.100',
          border: '1px solid',
          borderColor: 'divider',
        }}
      >
        <Box
          component={Link}
          href={cleanMobileHref}
          aria-label={imageAlt}
          sx={{ position: 'absolute', inset: 0, display: { xs: 'block', md: 'none' } }}
        >
          <Box
            key={`mobile-${activeMobileSlide?.id ?? mobileSrc}`}
            component="img"
            src={mobileSrc}
            alt={imageAlt}
            onError={() => {
              if (activeMobileSlide) {
                setFailedSlideIds((current) =>
                  new Set(current).add(`mobile:${activeMobileSlide.id}`),
                );
              } else setMobileFailed(true);
            }}
            loading="lazy"
            decoding="async"
            sx={{ display: 'block', width: '100%', height: '100%', objectFit: 'contain' }}
          />
        </Box>
        <Box
          component={Link}
          href={cleanDesktopHref}
          aria-label={imageAlt}
          sx={{ position: 'absolute', inset: 0, display: { xs: 'none', md: 'block' } }}
        >
          <Box
            key={`desktop-${activeDesktopSlide?.id ?? desktopSrc}`}
            component="img"
            src={desktopSrc}
            alt={imageAlt}
            onError={() => {
              if (activeDesktopSlide) {
                setFailedSlideIds((current) =>
                  new Set(current).add(`desktop:${activeDesktopSlide.id}`),
                );
              } else setDesktopFailed(true);
            }}
            loading="lazy"
            decoding="async"
            sx={{ display: 'block', width: '100%', height: '100%', objectFit: 'contain' }}
          />
        </Box>

        {usableMobileSlides.length > 1 ? (
          <Box sx={{ ...dotsSx, display: { xs: 'flex', md: 'none' } }}>
            {usableMobileSlides.map((slide, index) => (
              <Box
                key={`mobile-dot-${slide.id}`}
                component="button"
                type="button"
                aria-label={`نمایش بنر ${index + 1}`}
                aria-current={index === mobileIndex}
                onClick={() => setMobileIndex(index)}
                sx={dotSx(index === mobileIndex)}
              />
            ))}
          </Box>
        ) : null}
        {usableDesktopSlides.length > 1 ? (
          <Box sx={{ ...dotsSx, display: { xs: 'none', md: 'flex' } }}>
            {usableDesktopSlides.map((slide, index) => (
              <Box
                key={`desktop-dot-${slide.id}`}
                component="button"
                type="button"
                aria-label={`نمایش بنر ${index + 1}`}
                aria-current={index === desktopIndex}
                onClick={() => setDesktopIndex(index)}
                sx={dotSx(index === desktopIndex)}
              />
            ))}
          </Box>
        ) : null}
        {usableMobileSlides.length > 1 || usableDesktopSlides.length > 1 ? (
          <Stack
            direction="row"
            spacing={0.5}
            sx={{
              position: 'absolute',
              insetInlineEnd: { xs: 8, md: 12 },
              bottom: { xs: 8, md: 12 },
              zIndex: 3,
              bgcolor: 'rgba(0,0,0,.28)',
              borderRadius: 99,
              p: 0.25,
            }}
          >
            <Tooltip title="اسلاید قبلی">
              <IconButton
                size="small"
                aria-label="اسلاید قبلی"
                onClick={() => {
                  moveSlide(-1, false);
                  moveSlide(-1, true);
                }}
                sx={{ color: 'common.white', width: 30, height: 30 }}
              >
                <ArrowForwardRoundedIcon fontSize="small" />
              </IconButton>
            </Tooltip>
            <Tooltip title={paused ? 'ادامهٔ پخش خودکار' : 'توقف پخش خودکار'}>
              <IconButton
                size="small"
                aria-label={paused ? 'ادامهٔ پخش خودکار' : 'توقف پخش خودکار'}
                onClick={() => setPaused((current) => !current)}
                sx={{ color: 'common.white', width: 30, height: 30 }}
              >
                {paused ? (
                  <PlayArrowRoundedIcon fontSize="small" />
                ) : (
                  <PauseRoundedIcon fontSize="small" />
                )}
              </IconButton>
            </Tooltip>
            <Tooltip title="اسلاید بعدی">
              <IconButton
                size="small"
                aria-label="اسلاید بعدی"
                onClick={() => {
                  moveSlide(1, false);
                  moveSlide(1, true);
                }}
                sx={{ color: 'common.white', width: 30, height: 30 }}
              >
                <ArrowBackRoundedIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          </Stack>
        ) : null}
      </Box>
    </Box>
  );
}

const dotsSx = {
  position: 'absolute',
  insetInline: 0,
  bottom: 6,
  justifyContent: 'center',
  gap: 0.5,
  zIndex: 2,
} as const;

const dotSx = (active: boolean) => ({
  width: active ? 16 : 6,
  height: 6,
  p: 0,
  border: 0,
  borderRadius: 99,
  bgcolor: active ? 'secondary.main' : 'rgba(255,255,255,.72)',
  boxShadow: '0 1px 3px rgba(0,0,0,.22)',
  cursor: 'pointer',
  transition: 'width .2s ease',
});
