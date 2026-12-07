import { resolveSiteBaseUrl } from '@/seo/utils/url';

const SITEMAP_SECTIONS = ['static', 'products', 'categories', 'blog', 'pages'];

export default async function robots() {
  const baseUrl = ((await resolveSiteBaseUrl())?.toString() || 'http://62.3.41.87').replace(
    /\/+$/,
    '',
  );
  const facetedQueryDisallows = [
    '/*?*q=',
    '/*?*scope=',
    '/*?*add=',
    '/*?*sort=',
    '/*?*minPrice=',
    '/*?*maxPrice=',
    '/*?*attr.=',
    '/*?*attributes=',
  ];
  const internalDisallows = [
    '/admin/',
    '/api/',
    '/_next/',
    '/auth',
    '/cart',
    '/orders',
    '/wishlist',
    '/payments/verify',
    ...facetedQueryDisallows,
  ];
  const publicAllows = [
    '/',
    '/store',
    '/store/',
    '/torob/',
    '/torob_api/',
    '/product/',
    '/blog',
    '/blog/',
    '/page/',
    '/api/media/',
  ];
  const feedAllows = [
    '/api/torob/',
    '/api/searchchoice/products',
    '/api/snapppay/products',
    '/api/media/',
  ];

  return {
    rules: [
      {
        userAgent: '*',
        allow: [...publicAllows, ...feedAllows],
        disallow: internalDisallows,
      },
      {
        userAgent: ['TorobBot', 'torob', 'ZarebinBot'],
        allow: ['/', '/product/', '/torob/', '/torob_api/', '/api/torob/', '/api/media/'],
        disallow: ['/admin/', '/_next/'],
      },
      {
        userAgent: ['SearchChoiceBot', 'SearchChoice'],
        allow: ['/', '/product/', '/api/searchchoice/products', '/api/media/'],
        disallow: ['/admin/', '/_next/'],
      },
      {
        userAgent: [
          'Googlebot',
          'Googlebot-Image',
          'Googlebot-Video',
          'Google-InspectionTool',
          'AdsBot-Google',
          'Mediapartners-Google',
        ],
        allow: [...publicAllows, '/robots.txt', '/sitemap.xml', '/sitemap-index.xml'],
        disallow: internalDisallows,
      },
      {
        userAgent: ['Bingbot', 'DuckDuckBot', 'YandexBot'],
        allow: publicAllows,
        disallow: internalDisallows,
      },
      {
        userAgent: 'GPTBot',
        disallow: ['/admin/', '/api/', '/_next/'],
      },
    ],
    sitemap: [
      `${baseUrl}/sitemap-index.xml`,
      `${baseUrl}/sitemap.xml`,
      ...SITEMAP_SECTIONS.map((section) => `${baseUrl}/sitemaps/${section}.xml`),
    ],
    host: baseUrl,
  };
}
