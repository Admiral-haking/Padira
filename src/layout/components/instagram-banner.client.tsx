'use client';
import axios from 'axios';
import { useInstagramBannerCarouselController } from './instagram-banner.client.instagram-banner-carousel-controller';
import { renderInstagramBannerCarousel } from './instagram-banner.client.instagram-banner-carousel-view';
import { PADIRA_FALLBACK_ASSETS } from '@/content/padira-demo-content';

export type SlideItem = {
  id: string;
  placement?: string;
  active?: boolean;
  href: string;
  mediaId?: string;
  mediaDesktopId?: string;
  mediaMobileId?: string;
};

export type SlideResponse = {
  data?: SlideItem[];
};

export const FALLBACK_SRC = PADIRA_FALLBACK_ASSETS.hero;
export const DESKTOP_BREAKPOINT = '(min-width: 900px)';

export const fetcher = async (url: string): Promise<SlideResponse> => {
  try {
    const { data } = await axios.get<SlideResponse>(url);
    return data;
  } catch (err) {
    if (axios.isAxiosError(err)) {
      const message =
        (typeof err.response?.data === 'string' ? err.response.data : '') ||
        err.response?.statusText;
      throw new Error(message || 'Failed to load slides');
    }
    throw err;
  }
};

export default function InstagramBannerCarousel({
  initialSlides,
}: {
  initialSlides?: SlideItem[];
}) {
  const model = useInstagramBannerCarouselController({ initialSlides });
  return renderInstagramBannerCarousel(model);
}
