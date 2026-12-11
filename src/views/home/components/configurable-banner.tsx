'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Pause, Play } from 'lucide-react';

import { Button } from '@/components/ui/button';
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
    <div
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
    >
      <div className="relative aspect-[2/1] w-full overflow-hidden rounded-xl border border-border bg-muted min-[900px]:aspect-[4/1]">
        <Link
          href={cleanMobileHref}
          aria-label={imageAlt}
          className="absolute inset-0 block min-[900px]:hidden"
        >
          <img
            key={`mobile-${activeMobileSlide?.id ?? mobileSrc}`}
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
            className="block h-full w-full object-contain"
          />
        </Link>
        <Link
          href={cleanDesktopHref}
          aria-label={imageAlt}
          className="absolute inset-0 hidden min-[900px]:block"
        >
          <img
            key={`desktop-${activeDesktopSlide?.id ?? desktopSrc}`}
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
            className="block h-full w-full object-contain"
          />
        </Link>

        {usableMobileSlides.length > 1 ? (
          <div className="absolute inset-x-0 bottom-1.5 z-20 flex justify-center gap-2 min-[900px]:hidden">
            {usableMobileSlides.map((slide, index) => (
              <Button
                key={`mobile-dot-${slide.id}`}
                type="button"
                aria-label={`نمایش بنر ${index + 1}`}
                aria-current={index === mobileIndex}
                onClick={() => setMobileIndex(index)}
                variant="ghost"
                size="icon"
                className={bannerDotClass(index === mobileIndex)}
              />
            ))}
          </div>
        ) : null}
        {usableDesktopSlides.length > 1 ? (
          <div className="absolute inset-x-0 bottom-1.5 z-20 hidden justify-center gap-2 min-[900px]:flex">
            {usableDesktopSlides.map((slide, index) => (
              <Button
                key={`desktop-dot-${slide.id}`}
                type="button"
                aria-label={`نمایش بنر ${index + 1}`}
                aria-current={index === desktopIndex}
                onClick={() => setDesktopIndex(index)}
                variant="ghost"
                size="icon"
                className={bannerDotClass(index === desktopIndex)}
              />
            ))}
          </div>
        ) : null}
        {usableMobileSlides.length > 1 || usableDesktopSlides.length > 1 ? (
          <div className="absolute end-2 bottom-2 z-30 flex items-center gap-1 rounded-full bg-black/30 p-1 min-[900px]:end-3 min-[900px]:bottom-3">
            <Button
              variant="ghost"
              size="icon"
              title="اسلاید قبلی"
              aria-label="اسلاید قبلی"
              onClick={() => {
                moveSlide(-1, false);
                moveSlide(-1, true);
              }}
              className="size-[30px] rounded-full text-white hover:bg-white/15 hover:text-white"
            >
              <ArrowRight aria-hidden="true" className="size-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              title={paused ? 'ادامهٔ پخش خودکار' : 'توقف پخش خودکار'}
              aria-label={paused ? 'ادامهٔ پخش خودکار' : 'توقف پخش خودکار'}
              onClick={() => setPaused((current) => !current)}
              className="size-[30px] rounded-full text-white hover:bg-white/15 hover:text-white"
            >
              {paused ? (
                <Play aria-hidden="true" className="size-4" />
              ) : (
                <Pause aria-hidden="true" className="size-4" />
              )}
            </Button>
            <Button
              variant="ghost"
              size="icon"
              title="اسلاید بعدی"
              aria-label="اسلاید بعدی"
              onClick={() => {
                moveSlide(1, false);
                moveSlide(1, true);
              }}
              className="size-[30px] rounded-full text-white hover:bg-white/15 hover:text-white"
            >
              <ArrowLeft aria-hidden="true" className="size-4" />
            </Button>
          </div>
        ) : null}
      </div>
    </div>
  );
}

const bannerDotClass = (active: boolean) =>
  `h-1.5 min-w-0 rounded-full border-0 p-0 shadow-[0_1px_3px_rgba(0,0,0,.22)] transition-[width,background-color] duration-200 ${active ? 'w-4 bg-accent hover:bg-accent' : 'w-1.5 bg-white/70 hover:bg-white'}`;
