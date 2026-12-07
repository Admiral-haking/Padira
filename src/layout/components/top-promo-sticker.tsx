'use client';

import { Box, IconButton, Stack, Typography } from '@mui/material';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import LocalShippingOutlinedIcon from '@mui/icons-material/LocalShippingOutlined';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { SLIDE_PLACEMENTS } from '@/content/slide-placements';

const PROMO_HEIGHT_MOBILE = 32;
const PROMO_HEIGHT_DESKTOP = 40;

/** Remembers a dismissal for the rest of the visit, not forever. */
const DISMISS_KEY = 'app:top-promo-dismissed:v1';

const FALLBACK_MESSAGES = [
  'ارسال رایگان برای خریدهای منتخب پادیرا',
  'ضمانت اصالت کالا و بازگشت آسان',
  'تخفیف‌های تازه هر روز در پادیرا',
];

export type TopPromoArtwork = { id: string; src: string; href?: string };

function safePromoBackground(value?: string): string {
  const candidate = value?.trim();
  if (!candidate || /url\s*\(|[;{}]/i.test(candidate)) {
    return 'linear-gradient(90deg, #8F1D1D, #B83232)';
  }
  return /^(#[0-9a-f]{3,8}|rgba?\(|hsla?\(|linear-gradient\()/i.test(candidate)
    ? candidate
    : 'linear-gradient(90deg, #8F1D1D, #B83232)';
}

export type TopPromoConfig = {
  enabled: boolean;
  imageUrl?: string;
  mobileImageUrl?: string;
  href?: string;
  desktopHref?: string;
  mobileHref?: string;
  alt?: string;
  messages?: string[];
  textStyle?: string;
  background?: string;
  /** Prevents a device-specific slide from borrowing the other viewport's image. */
  strictDeviceArtwork?: boolean;
  desktopSlides?: TopPromoArtwork[];
  mobileSlides?: TopPromoArtwork[];
};

/**
 * The promotional strip above the header.
 *
 * Rebuilt around an operator-supplied image: it used to be a hardcoded blue band
 * with three baked-in Persian sentences and a decorative arrow motif, which meant
 * running a campaign required a code change. Artwork, link and visibility now all
 * come from site settings (see `TopPromoFields` in the site-info form), and the
 * strip falls back to the text ticker when no image is configured so it never
 * renders as an empty coloured bar.
 *
 * Geometry follows the reference storefront: a full-bleed ad above the header,
 * compact on phones and slightly taller on desktop.
 */
export default function TopPromoSticker({
  // Defaulted because this renders in the site shell: if a caller ever mounts it
  // without config, the strip should quietly fall back to the text ticker rather
  // than throw and take every page down with it.
  config = { enabled: true },
}: {
  config?: TopPromoConfig;
}) {
  const {
    visible,
    desktopSlides,
    mobileSlides,
    desktopSlideIndex,
    mobileSlideIndex,
    failedImages,
    setFailedImages,
    setPaused,
    dismiss,
  } = useTopPromoController(config);

  // Unmount entirely rather than collapsing to a zero-height box: an element
  // that is still in flow can be forced back to full height by any stray rule,
  // and that is exactly what left a 40px gap above the header after dismissal.
  if (!visible) return null;

  const activeDesktopSlide = desktopSlides[desktopSlideIndex];
  const activeMobileSlide = mobileSlides[mobileSlideIndex];
  const desktopImage =
    activeDesktopSlide?.src ||
    config.imageUrl ||
    (config.strictDeviceArtwork ? undefined : config.mobileImageUrl);
  const mobileImage =
    activeMobileSlide?.src ||
    config.mobileImageUrl ||
    (config.strictDeviceArtwork ? undefined : config.imageUrl);
  const usableDesktopImage = desktopImage && !failedImages.has(desktopImage) ? desktopImage : null;
  const usableMobileImage = mobileImage && !failedImages.has(mobileImage) ? mobileImage : null;
  const hasDesktopImage = Boolean(usableDesktopImage);
  const hasMobileImage = Boolean(usableMobileImage);
  const desktopHref = activeDesktopSlide?.href ?? config.desktopHref ?? config.href;
  const mobileHref = activeMobileSlide?.href ?? config.mobileHref ?? config.href;
  const configuredMessages = config.messages?.filter((message) => message.trim()) ?? [];
  const fallbackMessages = configuredMessages.length ? configuredMessages : FALLBACK_MESSAGES;
  const textStyle = ['fade', 'slide', 'ticker'].includes(config.textStyle ?? '')
    ? config.textStyle
    : 'fade';
  const fallbackBackground = safePromoBackground(config.background);
  // A ticker needs one continuous track. Animating every message separately
  // made two or three long strings cross over each other in the 40px strip.
  const animatedMessages =
    textStyle === 'ticker' ? [fallbackMessages.join('   •   ')] : fallbackMessages;

  const textArtwork = (
    <PromoTextArtwork
      animatedMessages={animatedMessages}
      textStyle={textStyle}
      messageCount={fallbackMessages.length}
    />
  );

  const artwork = (
    <PromoArtwork
      textArtwork={textArtwork}
      usableMobileImage={usableMobileImage}
      usableDesktopImage={usableDesktopImage}
      mobileSlideId={activeMobileSlide?.id}
      desktopSlideId={activeDesktopSlide?.id}
      alt={config.alt ?? ''}
      onImageError={(src) => setFailedImages((current) => new Set(current).add(src))}
    />
  );

  return (
    <Box
      id="top-promo-sticker"
      data-visible={visible ? 'true' : 'false'}
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
      sx={{
        position: 'relative',
        zIndex: 1110,
        width: '100%',
        height: { xs: PROMO_HEIGHT_MOBILE, lg: PROMO_HEIGHT_DESKTOP },
        overflow: 'hidden',
        transition: 'height .2s ease',
        bgcolor: 'secondary.dark',
        '@keyframes promoArtworkIn': {
          from: { opacity: 0.35 },
          to: { opacity: 1 },
        },
        '@media (prefers-reduced-motion: reduce)': {
          '& img': { animation: 'none' },
        },
      }}
    >
      {/* Nothing rendered once dismissed — a clipped 40px subtree still costs
          layout and keeps its images in the document. */}
      {visible ? (
        <Box
          sx={{
            position: 'relative',
            width: '100%',
            height: '100%',
            overflow: 'hidden',
            // Only a backdrop for the text fallback; an image covers it entirely.
            bgcolor: {
              xs: hasMobileImage ? 'grey.100' : fallbackBackground,
              lg: hasDesktopImage ? 'grey.100' : fallbackBackground,
            },
            background: {
              xs: hasMobileImage ? undefined : fallbackBackground,
              lg: hasDesktopImage ? undefined : fallbackBackground,
            },
            color: 'common.white',
          }}
        >
          {artwork}
          {mobileHref ? (
            <Box
              component={Link}
              href={mobileHref}
              aria-label={config.alt || 'مشاهده کمپین'}
              sx={{ position: 'absolute', inset: 0, display: { xs: 'block', md: 'none' } }}
            />
          ) : null}
          {desktopHref ? (
            <Box
              component={Link}
              href={desktopHref}
              aria-label={config.alt || 'مشاهده کمپین'}
              sx={{ position: 'absolute', inset: 0, display: { xs: 'none', md: 'block' } }}
            />
          ) : null}

          <IconButton
            aria-label="بستن نوار تبلیغاتی"
            onClick={dismiss}
            sx={{
              position: 'absolute',
              insetInlineEnd: { xs: 4, sm: 10 },
              top: '50%',
              transform: 'translateY(-50%)',
              width: 36,
              height: 36,
              color: 'common.white',
              bgcolor: 'rgba(16,16,16,.28)',
              backdropFilter: 'blur(3px)',
              '&:hover': { bgcolor: 'rgba(16,16,16,.46)' },
            }}
          >
            <CloseRoundedIcon sx={{ fontSize: 20 }} />
          </IconButton>
        </Box>
      ) : null}
    </Box>
  );
}

function PromoTextArtwork({
  animatedMessages,
  textStyle,
  messageCount,
}: {
  animatedMessages: string[];
  textStyle?: string;
  messageCount: number;
}) {
  return (
    <Stack
      direction="row"
      alignItems="center"
      justifyContent="center"
      sx={{
        position: 'absolute',
        inset: 0,
        '@keyframes promoMessage': {
          '0%': { opacity: 0, transform: 'translateY(5px)' },
          '8%, 29%': { opacity: 1, transform: 'translateY(0)' },
          '34%, 100%': { opacity: 0, transform: 'translateY(-5px)' },
        },
        '@keyframes promoSlide': {
          '0%': { opacity: 0, transform: 'translateY(100%)' },
          '8%, 29%': { opacity: 1, transform: 'translateY(0)' },
          '34%, 100%': { opacity: 0, transform: 'translateY(-100%)' },
        },
        '@keyframes promoTicker': {
          '0%': { opacity: 1, transform: 'translateX(110%)' },
          '100%': { opacity: 1, transform: 'translateX(-110%)' },
        },
      }}
    >
      {animatedMessages.map((message, index) => (
        <Stack
          key={message}
          direction="row"
          alignItems="center"
          justifyContent="center"
          gap={1}
          sx={{
            position: 'absolute',
            inset: 0,
            px: 6,
            minWidth: 0,
            overflow: textStyle === 'ticker' ? 'visible' : 'hidden',
            opacity: animatedMessages.length === 1 && textStyle !== 'ticker' ? 1 : 0,
            animation:
              animatedMessages.length === 1 && textStyle !== 'ticker'
                ? 'none'
                : textStyle === 'ticker'
                  ? `promoTicker ${messageCount * 5}s linear infinite`
                  : textStyle === 'slide'
                    ? `promoSlide ${messageCount * 4}s ease-in-out infinite`
                    : `promoMessage ${messageCount * 4}s ease-in-out infinite`,
            animationDelay: `${index * 4 - 0.9}s`,
            animationFillMode: 'forwards',
            '@media (prefers-reduced-motion: reduce)': {
              animation: 'none',
              opacity: index === 0 ? 1 : 0,
              transform: 'none',
            },
          }}
        >
          <LocalShippingOutlinedIcon sx={{ fontSize: 18 }} />
          <Typography
            title={message}
            sx={{
              minWidth: 0,
              maxWidth: textStyle === 'ticker' ? 'unset' : '100%',
              flexShrink: textStyle === 'ticker' ? 0 : 1,
              overflow: 'hidden',
              textOverflow: textStyle === 'ticker' ? 'clip' : 'ellipsis',
              whiteSpace: 'nowrap',
              fontSize: { xs: 11.5, md: 13 },
              fontWeight: 600,
              lineHeight: 1.4,
            }}
          >
            {message}
          </Typography>
        </Stack>
      ))}
    </Stack>
  );
}

function PromoArtwork({
  textArtwork,
  usableMobileImage,
  usableDesktopImage,
  mobileSlideId,
  desktopSlideId,
  alt,
  onImageError,
}: {
  textArtwork: React.ReactNode;
  usableMobileImage: string | null;
  usableDesktopImage: string | null;
  mobileSlideId?: string;
  desktopSlideId?: string;
  alt: string;
  onImageError: (src: string) => void;
}) {
  return (
    <Box sx={{ position: 'absolute', inset: 0 }}>
      {textArtwork}
      {usableMobileImage ? (
        <Box
          key={`mobile-${mobileSlideId ?? usableMobileImage}`}
          component="img"
          src={usableMobileImage}
          onError={() => onImageError(usableMobileImage)}
          alt={alt}
          loading="eager"
          sx={{
            position: 'absolute',
            inset: 0,
            display: { xs: 'block', lg: 'none' },
            width: '100%',
            height: '100%',
            // The promo contract is intentionally non-cropping. Letterboxing
            // is preferable to cutting campaign text or product artwork.
            objectFit: 'contain',
            animation: 'promoArtworkIn 300ms ease-out',
          }}
        />
      ) : null}
      {usableDesktopImage ? (
        <Box
          key={`desktop-${desktopSlideId ?? usableDesktopImage}`}
          component="img"
          src={usableDesktopImage}
          onError={() => onImageError(usableDesktopImage)}
          alt={alt}
          loading="eager"
          sx={{
            position: 'absolute',
            inset: 0,
            display: { xs: 'none', lg: 'block' },
            width: '100%',
            height: '100%',
            objectFit: 'contain',
            animation: 'promoArtworkIn 300ms ease-out',
          }}
        />
      ) : null}
    </Box>
  );
}

function useTopPromoController(config: TopPromoConfig) {
  const [dismissed, setDismissed] = useState(false);
  const [paused, setPaused] = useState(false);
  const [desktopSlideIndex, setDesktopSlideIndex] = useState(0);
  const [mobileSlideIndex, setMobileSlideIndex] = useState(0);
  const [pageVisible, setPageVisible] = useState(true);
  const [failedImages, setFailedImages] = useState<Set<string>>(() => new Set());

  // Read the dismissal after mount. Doing it during render would diverge from the
  // server-rendered markup and trip a hydration mismatch.
  useEffect(() => {
    try {
      if (window.sessionStorage.getItem(DISMISS_KEY) === '1') setDismissed(true);
    } catch {
      // Private mode / storage disabled — the strip simply stays visible.
    }
  }, []);

  const visible = config.enabled && !dismissed;
  const desktopSlides = config.desktopSlides ?? [];
  const mobileSlides = config.mobileSlides ?? [];

  useEffect(() => {
    if (paused || !pageVisible || (desktopSlides.length < 2 && mobileSlides.length < 2)) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setInterval(() => {
      if (desktopSlides.length > 1) {
        setDesktopSlideIndex((index) => (index + 1) % desktopSlides.length);
      }
      if (mobileSlides.length > 1) {
        setMobileSlideIndex((index) => (index + 1) % mobileSlides.length);
      }
    }, 7000);
    return () => window.clearInterval(timer);
  }, [desktopSlides.length, mobileSlides.length, pageVisible, paused]);

  useEffect(() => {
    const sync = () => setPageVisible(document.visibilityState === 'visible');
    sync();
    document.addEventListener('visibilitychange', sync);
    return () => document.removeEventListener('visibilitychange', sync);
  }, []);

  useEffect(() => {
    if (desktopSlideIndex >= desktopSlides.length) setDesktopSlideIndex(0);
    if (mobileSlideIndex >= mobileSlides.length) setMobileSlideIndex(0);
  }, [desktopSlideIndex, desktopSlides.length, mobileSlideIndex, mobileSlides.length]);

  useEffect(() => {
    // The shell reads these to position sticky chrome; keep the contract intact.
    const desktop = window.matchMedia(`(min-width: ${SLIDE_PLACEMENTS['top-promo'].breakpoint}px)`);
    const syncOffsets = () => {
      const promoHeight = desktop.matches ? PROMO_HEIGHT_DESKTOP : PROMO_HEIGHT_MOBILE;
      document.documentElement.style.setProperty(
        '--shell-top-offset',
        visible ? `${100 + promoHeight}px` : '100px',
      );
      document.documentElement.style.setProperty(
        '--top-promo-height',
        visible ? `${promoHeight}px` : '0px',
      );
    };
    syncOffsets();
    desktop.addEventListener('change', syncOffsets);
    return () => {
      desktop.removeEventListener('change', syncOffsets);
      document.documentElement.style.removeProperty('--shell-top-offset');
      document.documentElement.style.removeProperty('--top-promo-height');
    };
  }, [visible]);

  const dismiss = () => {
    setDismissed(true);
    try {
      window.sessionStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // Nothing to persist to; the strip still closes for this page view.
    }
  };

  return {
    visible,
    desktopSlides,
    mobileSlides,
    desktopSlideIndex,
    mobileSlideIndex,
    failedImages,
    setFailedImages,
    setPaused,
    dismiss,
  };
}
