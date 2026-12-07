import { buildMediaUrl, resolveSiteBaseUrl, toAbsoluteUrl } from '@/seo/utils/url';
import { loadSiteInfo } from '@/lib/cache';

type JsonLdPost = {
  slug: string;
  title: string;
  excerpt?: string | null;
  coverImageUrl?: string | null;
  publishedAt?: string | null;
  updatedAt?: string | null;
};

function serializeJsonLd(value: unknown): string | null {
  try {
    return JSON.stringify(value);
  } catch {
    return null;
  }
}

export async function buildBlogPostJsonLd(post: JsonLdPost): Promise<string | null> {
  const siteInfo = await loadSiteInfo().catch(() => null);
  const baseUrl = resolveSiteBaseUrl();
  const absoluteUrl = toAbsoluteUrl(`/blog/${post.slug}`, baseUrl);
  const coverAbsoluteUrl = post.coverImageUrl
    ? toAbsoluteUrl(post.coverImageUrl, baseUrl)
    : undefined;
  // Generic fallback: this file is shared by both stores, so naming one here
  // put the wrong brand in the other's article structured data.
  const appName = siteInfo?.appName?.trim() || 'فروشگاه';
  const logoId = (
    siteInfo?.logo?.thumbId ??
    siteInfo?.logo?.mobileId ??
    siteInfo?.logo?.originalId
  )?.toString();
  const logoUrl = logoId ? buildMediaUrl(logoId, baseUrl ?? undefined) : undefined;

  const publisher: Record<string, unknown> = {
    '@type': 'Organization',
    name: appName,
    url: baseUrl?.toString(),
  };
  if (logoUrl) publisher.logo = { '@type': 'ImageObject', url: logoUrl };

  return serializeJsonLd({
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    '@id': absoluteUrl,
    headline: post.title,
    description: post.excerpt ?? undefined,
    datePublished: post.publishedAt ?? undefined,
    dateModified: post.updatedAt ?? post.publishedAt ?? undefined,
    url: absoluteUrl,
    mainEntityOfPage: { '@type': 'WebPage', '@id': absoluteUrl },
    author: { '@type': 'Person', name: appName },
    publisher,
    image: coverAbsoluteUrl
      ? [{ '@type': 'ImageObject', url: coverAbsoluteUrl, caption: post.title }]
      : undefined,
    speakable: {
      '@type': 'SpeakableSpecification',
      xpath: ['/html/body//article//h1', '/html/body//article//p[1]'],
    },
  });
}
