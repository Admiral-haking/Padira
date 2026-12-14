import type { MetadataRoute } from 'next';

import { loadSiteInfo } from '@/lib/cache';
import { buildMediaUrl, resolveSiteBaseUrl } from '@/seo/utils/url';
import { PADIRA_DEMO_COPY } from '@/content/padira-demo-content';
import { resolveStoreName } from '@/services/settings/storeName';

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const info = await loadSiteInfo().catch(() => null);
  const baseUrl = resolveSiteBaseUrl();
  const appName = await resolveStoreName().catch(() => 'پادیرا');
  const description = info?.description?.trim() || PADIRA_DEMO_COPY.footer.bio;
  const logoId = (
    info?.logo?.thumbId ??
    info?.logo?.mobileId ??
    info?.logo?.originalId
  )?.toString();
  const iconUrl = logoId ? buildMediaUrl(logoId, baseUrl ?? undefined) : '/padira-icon.svg';

  return {
    name: appName,
    short_name: appName.slice(0, 12),
    description,
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#FFF8EC',
    theme_color: '#2C1A16',
    dir: 'rtl',
    lang: 'fa-IR',
    categories: ['shopping', 'business'],
    icons: [
      {
        src: iconUrl,
        sizes: '192x192',
        type: logoId ? 'image/png' : 'image/svg+xml',
        purpose: 'any',
      },
      {
        src: iconUrl,
        sizes: '512x512',
        type: logoId ? 'image/png' : 'image/svg+xml',
        purpose: 'maskable',
      },
    ],
    shortcuts: [
      {
        name: 'فروشگاه',
        short_name: 'فروشگاه',
        url: '/store',
        description: 'مشاهده دسته‌بندی‌ها و محصولات',
      },
      {
        name: 'جست‌وجو',
        short_name: 'جست‌وجو',
        url: '/search',
        description: 'جست‌وجوی سریع محصولات',
      },
      {
        name: 'وبلاگ',
        short_name: 'وبلاگ',
        url: '/blog',
        description: 'مطالب و راهنماها',
      },
    ],
  };
}
