'use server';

import { showsOnDesktop, showsOnMobile } from '@/content/slide-placements';
import { PADIRA_FALLBACK_ASSETS } from '@/content/padira-demo-content';
import { loadSlides } from '@/lib/cache';
import HeroSliderClient, { type HeroSlide } from './hero-slider.client';

/**
 * The homepage hero.
 *
 * The `Slide` model and its admin screen already existed but nothing ever
 * rendered them — `loadSlides()` had no callers, so whatever an operator
 * uploaded went nowhere. This is that data finally reaching the page.
 *
 * Desktop and mobile get their own lists rather than one list shown twice: a
 * slide marked `mobile` never reaches the desktop rotation and needs no desktop
 * artwork, and vice versa. Slides marked `both` appear in each.
 *
 * Deliberately not wrapped in a `SectionCard`: the hero is the one full-bleed
 * element on the page, so a heading and a border around it would just make it
 * another row.
 */
export default async function HeroSlider() {
  const slides = await loadSlides();
  if (!slides.length) {
    const fallbackSlide: HeroSlide = {
      id: 'padira-demo-hero',
      href: '/store',
      desktopSrc: PADIRA_FALLBACK_ASSETS.hero,
      mobileSrc: PADIRA_FALLBACK_ASSETS.hero,
      alt: 'مواد اولیه و ابزار قنادی پادیرا',
    };
    return <HeroSliderClient desktopSlides={[fallbackSlide]} mobileSlides={[fallbackSlide]} />;
  }

  const toItem = (slide: (typeof slides)[number]): HeroSlide => {
    // `mediaId` is the legacy single-image field; desktop/mobile were added
    // later. Fall back through all three so old documents still render.
    // A missing device-specific image must not silently borrow the other
    // viewport's artwork. Legacy documents are already normalized to mediaId.
    const desktop = slide.mediaDesktopId || slide.mediaId || '';
    const mobile = slide.mediaMobileId || slide.mediaId || '';
    // `?type=original` is not optional here. A bare `/api/media/<id>` resolves to
    // `thumbId` — a 320x320 `fit: 'cover'` crop — so a 2880x780 banner arrived
    // with its left and right thirds cut off, at 320px, and got stretched across
    // a ~920px box. That one missing query string was the whole "the slider
    // won't take my images, shows them cropped, and looks low quality" report.
    return {
      id: slide.id,
      href: slide.href,
      desktopSrc: `/api/media/${desktop}?type=original`,
      mobileSrc: `/api/media/${mobile}?type=original`,
      alt: 'بنر لوازم قنادی پادیرا',
    };
  };

  const desktopSlides = slides.filter((slide) => showsOnDesktop(slide.device)).map(toItem);
  const mobileSlides = slides.filter((slide) => showsOnMobile(slide.device)).map(toItem);

  if (!desktopSlides.length && !mobileSlides.length) return null;

  return <HeroSliderClient desktopSlides={desktopSlides} mobileSlides={mobileSlides} />;
}
