'use client';

import { Button } from '@/components/ui/button';
import { Truck, X } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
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
    <div
      id="top-promo-sticker"
      data-visible={visible ? 'true' : 'false'}
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
      className="relative z-[1110] h-8 w-full overflow-hidden bg-secondary transition-[height] duration-200 min-[1200px]:h-10 motion-reduce:transition-none"
    >
      {/* Nothing rendered once dismissed — a clipped 40px subtree still costs
          layout and keeps its images in the document. */}
      {visible ? (
        <div
          className="relative h-full w-full overflow-hidden text-white [background:var(--promo-bg-mobile)] min-[1200px]:[background:var(--promo-bg-desktop)]"
          style={
            {
              '--promo-bg-mobile': hasMobileImage ? '#f5f5f5' : fallbackBackground,
              '--promo-bg-desktop': hasDesktopImage ? '#f5f5f5' : fallbackBackground,
            } as CSSProperties
          }
        >
          {artwork}
          {mobileHref ? (
            <Link
              href={mobileHref}
              aria-label={config.alt || 'مشاهده کمپین'}
              className="absolute inset-0 block min-[900px]:hidden"
            />
          ) : null}
          {desktopHref ? (
            <Link
              href={desktopHref}
              aria-label={config.alt || 'مشاهده کمپین'}
              className="absolute inset-0 hidden min-[900px]:block"
            />
          ) : null}

          <Button
            type="button"
            aria-label="بستن نوار تبلیغاتی"
            onClick={dismiss}
            variant="ghost"
            size="icon"
            className="absolute end-1 top-1/2 z-10 size-9 -translate-y-1/2 rounded-full bg-black/30 text-white backdrop-blur-[3px] hover:bg-black/45 hover:text-white min-[600px]:end-2.5"
          >
            <X size={20} />
          </Button>
        </div>
      ) : null}
    </div>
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
    <div className="absolute inset-0 flex items-center justify-center">
      {animatedMessages.map((message, index) => (
        <div
          key={message}
          data-promo-message="true"
          data-index={index}
          className={`absolute inset-0 flex min-w-0 items-center justify-center gap-2 px-12 ${
            textStyle === 'ticker' ? 'overflow-visible' : 'overflow-hidden'
          }`}
          style={{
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
          }}
        >
          <Truck size={18} className="shrink-0" aria-hidden="true" />
          <span
            title={message}
            className="block min-w-0 overflow-hidden whitespace-nowrap text-[11.5px] font-semibold leading-[1.4] min-[900px]:text-[13px]"
            style={{
              maxWidth: textStyle === 'ticker' ? 'unset' : '100%',
              flexShrink: textStyle === 'ticker' ? 0 : 1,
              textOverflow: textStyle === 'ticker' ? 'clip' : 'ellipsis',
            }}
          >
            {message}
          </span>
        </div>
      ))}
    </div>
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
  textArtwork: ReactNode;
  usableMobileImage: string | null;
  usableDesktopImage: string | null;
  mobileSlideId?: string;
  desktopSlideId?: string;
  alt: string;
  onImageError: (src: string) => void;
}) {
  return (
    <div className="absolute inset-0">
      {textArtwork}
      {usableMobileImage ? (
        <img
          key={`mobile-${mobileSlideId ?? usableMobileImage}`}
          src={usableMobileImage}
          onError={() => onImageError(usableMobileImage)}
          alt={alt}
          loading="eager"
          className="padira-promo-artwork absolute inset-0 block h-full w-full object-contain min-[1200px]:hidden"
        />
      ) : null}
      {usableDesktopImage ? (
        <img
          key={`desktop-${desktopSlideId ?? usableDesktopImage}`}
          src={usableDesktopImage}
          onError={() => onImageError(usableDesktopImage)}
          alt={alt}
          loading="eager"
          className="padira-promo-artwork absolute inset-0 hidden h-full w-full object-contain min-[1200px]:block"
        />
      ) : null}
    </div>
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
