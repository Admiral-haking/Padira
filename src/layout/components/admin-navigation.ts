export type AdminNavigationSection = {
  readonly title: string;
  readonly hrefs: readonly string[];
};

export const adminNavigationSections = [
  {
    title: 'نمای کلی',
    hrefs: [
      '/admin',
      '/admin/marketplace-health',
      '/admin/inventory-comparison',
      '/admin/inventory-risk',
      '/admin/sales-reports',
    ],
  },
  {
    title: 'فروش و مارکت‌پلیس',
    hrefs: [
      '/admin/orders',
      '/admin/tapsishop',
      '/admin/marketplace-linkage',
      '/admin/marketplace-product-creation',
      '/admin/campaign-links',
      '/admin/offers',
    ],
  },
  {
    title: 'کاتالوگ و انبار',
    hrefs: [
      '/admin/catalog/products',
      '/admin/catalog/variants',
      '/admin/catalog/product-types',
      '/admin/catalog/categories',
      '/admin/labels',
      '/admin/wms',
      '/admin/stock-notifications',
    ],
  },
  {
    title: 'ارسال و حسابداری',
    hrefs: [
      '/admin/tracking',
      '/admin/transport',
      '/admin/tapin',
      '/admin/accounting',
      '/admin/payment-quality',
    ],
  },
  {
    title: 'محتوا و رشد',
    hrefs: [
      '/admin/media',
      '/admin/slide',
      '/admin/brand',
      '/admin/blog/posts',
      '/admin/blog/categories',
      '/admin/pages',
      '/admin/seo',
      '/admin/seo/meta-overrides',
      '/admin/notification-flows',
      '/admin/product-questions',
      '/admin/reviews',
    ],
  },
  {
    title: 'سیستم و دسترسی',
    hrefs: [
      '/admin/integrations/ai',
      '/admin/ai/marketplace-agent',
      '/admin/error-logs',
      '/admin/audit-logs',
      '/admin/faratamas',
      '/admin/voice',
      '/admin/users',
      '/admin/settings/site-info',
      '/admin/settings/site-config',
      '/admin/help',
      '/admin/developer',
    ],
  },
  { title: 'سایر', hrefs: [] },
] as const satisfies readonly AdminNavigationSection[];

export const adminQuickNavigationHrefs = [
  '/admin/catalog/products',
  '/admin/catalog/variants',
  '/admin/orders',
] as const;

export function adminNavigationSectionFor(href: string) {
  return (
    adminNavigationSections.find((section) => section.hrefs.some((entry) => entry === href))
      ?.title ?? 'سایر'
  );
}

export function isAdminNavigationRouteActive(pathname: string, href: string) {
  if (href === '/admin') return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function adminNavigationSectionForPath(pathname: string) {
  return (
    adminNavigationSections.find((section) =>
      section.hrefs.some((href) => isAdminNavigationRouteActive(pathname, href)),
    )?.title ?? 'سایر'
  );
}
