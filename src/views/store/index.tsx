import { Box, Container } from '@mui/material';
import { Suspense } from 'react';
import StoreCategoryHeader from './components/StoreCategoryHeader';
import StoreProductGrid from './components/grid';
import type { StoreCategoryContext } from './data';
import StoreProductGridSkeleton from './components/grid-skeleton';
import { loadSiteInfo } from '@/lib/cache';
import { buildMediaUrl, resolveSiteBaseUrl, toAbsoluteUrl } from '@/seo/utils/url';

export type StoreViewSearchParams = Record<string, string | string[] | undefined>;

function serializeJsonLd(value: unknown): string | null {
  if (!value) return null;
  try {
    return JSON.stringify(value);
  } catch {
    return null;
  }
}

export default async function StoreView({
  searchParams,
  context,
}: {
  searchParams: StoreViewSearchParams;
  context: StoreCategoryContext;
}) {
  const siteInfo = await loadSiteInfo();
  // Awaited once here — the previous layout awaited the same promise separately
  // for the hero and the grid.
  const resolvedSearchParams = await searchParams;
  const baseUrl = resolveSiteBaseUrl();
  const categoryPath = context.active.path;
  const storeUrl = toAbsoluteUrl(`/store/${categoryPath}`, baseUrl);
  const storeName = context.active.name || siteInfo?.appName || 'Store';

  const logoId = (
    siteInfo?.logo?.thumbId ??
    siteInfo?.logo?.mobileId ??
    siteInfo?.logo?.originalId
  )?.toString();
  const logoUrl = logoId ? buildMediaUrl(logoId, baseUrl ?? undefined) : undefined;

  const phoneNumbers = (siteInfo?.phones ?? [])
    .map((entry) => entry?.number?.trim())
    .filter((value): value is string => Boolean(value));
  const addresses = (siteInfo?.addresses ?? [])
    .map((entry) => {
      const street = entry?.address?.trim();
      if (!street) {
        return undefined;
      }
      const result: Record<string, unknown> = {
        '@type': 'PostalAddress',
        streetAddress: street,
      };
      if (entry?.label?.trim()) {
        result.name = entry.label.trim();
      }
      return result;
    })
    .filter((value): value is Record<string, unknown> => Boolean(value));
  const socialLinks = (siteInfo?.socials ?? [])
    .map((entry) => entry?.url?.trim())
    .filter((value): value is string => Boolean(value));

  const storeJsonLd: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Store',
    '@id': storeUrl,
    name: storeName,
    url: storeUrl,
  };

  if (siteInfo?.description?.trim()) {
    storeJsonLd.description = siteInfo.description.trim();
  }
  if (logoUrl) {
    storeJsonLd.image = [logoUrl];
  }
  if (phoneNumbers.length > 0) {
    storeJsonLd.telephone = phoneNumbers.length === 1 ? phoneNumbers[0] : phoneNumbers;
  }
  if (addresses.length > 0) {
    storeJsonLd.address = addresses.length === 1 ? addresses[0] : addresses;
  }
  if (socialLinks.length > 0) {
    storeJsonLd.sameAs = socialLinks;
  }
  if (baseUrl) {
    storeJsonLd.isPartOf = {
      '@type': 'WebSite',
      name: storeName,
      url: baseUrl.toString(),
    };
  }

  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { name: 'صفحه اصلی', url: toAbsoluteUrl('/', baseUrl) },
      { name: 'فروشگاه', url: toAbsoluteUrl('/store', baseUrl) },
      ...context.breadcrumbs.map((category) => ({
        name: category.name,
        url: toAbsoluteUrl(`/store/${category.path}`, baseUrl),
      })),
    ].map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: item.url,
    })),
  };

  const serializedStoreJsonLd = serializeJsonLd({
    '@context': 'https://schema.org',
    '@graph': [
      { ...storeJsonLd, '@context': undefined },
      { ...breadcrumbJsonLd, '@context': undefined },
    ],
  });

  return (
    <>
      <Container
        maxWidth="xl"
        sx={{
          position: 'relative',
          my: { xs: 1.5, md: 2 },
          px: { xs: 2, sm: 2.5, lg: 3 },
        }}
      >
        <StoreCategoryHeader category={context} />

        <Box
          sx={{
            mt: { xs: 1.5, md: 1.75 },
            minWidth: 0,
          }}
        >
          <Box sx={{ minWidth: 0 }}>
            <Suspense fallback={<StoreProductGridSkeleton />}>
              <StoreProductGrid searchParams={resolvedSearchParams} category={context} />
            </Suspense>
          </Box>
        </Box>
      </Container>
      {serializedStoreJsonLd && (
        <Box
          component="script"
          type="application/ld+json"
          sx={{ display: 'none' }}
          dangerouslySetInnerHTML={{ __html: serializedStoreJsonLd }}
        />
      )}
    </>
  );
}
