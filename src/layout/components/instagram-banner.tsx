import ReactDOM from 'react-dom';
import { getImageProps } from 'next/image';
import { listSlides } from '@/services/content/slideService';
import InstagramBannerCarousel from './instagram-banner.client';
import { PADIRA_FALLBACK_ASSETS } from '@/content/padira-demo-content';

const FALLBACK_SRC = PADIRA_FALLBACK_ASSETS.hero;
const DESKTOP_BREAKPOINT = '(min-width: 900px)';

export default async function InstagramBanner() {
  // Fetch slides on the server so the LCP banner image is present in the SSR
  // HTML instead of waiting for a client-side fetch after hydration.
  let initialSlides: Awaited<ReturnType<typeof listSlides>> = [];
  try {
    initialSlides = await listSlides({ limit: 8, placement: 'home-hero', activeOnly: true });
  } catch {
    initialSlides = [];
  }

  const first = initialSlides.find(
    (slide) => slide.href && (slide.mediaMobileId || slide.mediaDesktopId || slide.mediaId),
  );
  const mobileId = first?.mediaMobileId || first?.mediaDesktopId || first?.mediaId;
  const desktopId = first?.mediaDesktopId || first?.mediaId || first?.mediaMobileId;

  if (mobileId) {
    // Preload the exact direct URL the carousel's mobile <img> requests (incl.
    // the downscale width) so the preload primes the cache instead of fetching a
    // second copy — this is the mobile LCP image.
    ReactDOM.preload(`/api/media/${mobileId}?type=mobile&w=414`, {
      as: 'image',
      fetchPriority: 'high',
    });
  }
  if (desktopId) {
    // Desktop goes through the Next optimizer, so preload the same srcSet the
    // carousel <source> emits rather than the raw media URL.
    const {
      props: { srcSet: desktopSrcSet },
    } = getImageProps({
      alt: '',
      sizes: '100vw',
      src: `/api/media/${desktopId}?type=original`,
      width: 1920,
      height: 720,
      quality: 75,
    });
    ReactDOM.preload(`/api/media/${desktopId}?type=original`, {
      as: 'image',
      fetchPriority: 'high',
      imageSrcSet: desktopSrcSet,
      imageSizes: '100vw',
      media: DESKTOP_BREAKPOINT,
    });
  }
  if (!mobileId && !desktopId) {
    ReactDOM.preload(FALLBACK_SRC, { as: 'image', fetchPriority: 'high' });
  }

  return (
    <InstagramBannerCarousel
      initialSlides={initialSlides.map((slide) => ({
        id: String(slide.id),
        placement: slide.placement,
        active: slide.active,
        href: slide.href,
        mediaId: slide.mediaId ? String(slide.mediaId) : undefined,
        mediaDesktopId: slide.mediaDesktopId ? String(slide.mediaDesktopId) : undefined,
        mediaMobileId: slide.mediaMobileId ? String(slide.mediaMobileId) : undefined,
      }))}
    />
  );
}
