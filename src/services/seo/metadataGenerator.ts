import type { Metadata } from 'next';
import type { Types } from 'mongoose';

import { loadSiteInfo } from '@/lib/cache';
import { resolveSeoForRoute, type Seo } from './metaResolve';
import { buildMediaUrl, resolveSiteBaseUrl, toAbsoluteUrl } from '@/seo/utils/url';

type MediaLike = {
  id?: Types.ObjectId | string | null;
  url?: string | null;
  alt?: string | null;
};

type GenerateMetadataInput = {
  slug: string;
  entitySeo?: Seo;
  categorySeo?: Seo;
  defaults?: {
    title?: string | null;
    description?: string | null;
    canonical?: string | null;
    noindex?: boolean | null;
    image?: MediaLike | null;
  };
  openGraphType?: string;
  other?: Record<string, string | undefined | null>;
};

type GenerateMetadataResult = {
  metadata: Metadata;
  jsonLd?: unknown;
};

function toStringId(value: Types.ObjectId | string | null | undefined): string | undefined {
  if (!value) return undefined;
  return typeof value === 'string' ? value : value.toString();
}

function coalesce<T>(...values: Array<T | null | undefined>): T | undefined {
  for (const value of values) {
    if (value !== undefined && value !== null) {
      return value;
    }
  }
  return undefined;
}

function coalesceText(...values: Array<string | null | undefined>): string | undefined {
  for (const value of values) {
    if (typeof value === 'string') {
      const trimmed = value.trim();
      if (trimmed.length > 0) return trimmed;
    }
  }
  return undefined;
}

function normalizeCanonical(canonical: string | undefined, base?: URL): string | undefined {
  if (!canonical) return undefined;
  if (/^https?:\/\//i.test(canonical)) {
    return canonical;
  }
  if (canonical.startsWith('//')) {
    return canonical;
  }
  if (!canonical.startsWith('/')) {
    canonical = `/${canonical}`;
  }
  return toAbsoluteUrl(canonical, base);
}

// Google renders ~60 chars of <title> and ~160 of meta description. Keep these in
// sync with seoAudit's TITLE_MAX / DESC_MAX. The root layout appends " | {brand}"
// to non-absolute titles, so the title budget here is for the page-specific part.
const TITLE_MAX = 60;
const DESC_MAX = 160;

/**
 * Social cards are not search results and have a much smaller budget than
 * Google's 160 characters. Telegram, WhatsApp, X and Facebook all clip the
 * preview text around 110 — anything past that is written into the page but
 * never read, and on the narrower clients it visibly overflows the card.
 *
 * `og:`/`twitter:` descriptions are therefore clamped separately from the meta
 * description rather than reusing it, which is what pushed product pages to 139
 * and category pages to 132 characters in their cards.
 */
const OG_DESC_MAX = 110;

/**
 * Clamp overly long text to `max` chars without cutting a word in half, so a long
 * DB override (the SEO engine occasionally produces one) can never ship a title or
 * description past Google's truncation point. Trims at the last space before the
 * limit; falls back to a hard cut if there's no space to break on.
 */
function clampText(text: string, max: number): string {
  if (text.length <= max) return text;
  const slice = text.slice(0, max);
  const lastSpace = slice.lastIndexOf(' ');
  return (lastSpace > max * 0.6 ? slice.slice(0, lastSpace) : slice).trimEnd();
}

/**
 * Clamp for social cards, which show the text as a standalone blurb rather than
 * as a snippet under a search result.
 *
 * Prefers to end on a sentence boundary. A plain word-boundary cut leaves a
 * dangling fragment — "…مشخصات، قیمت و راهنمای خرید. برای" — which reads as
 * broken copy on a card, where a search snippet would just look truncated. Falls
 * back to a word cut with an ellipsis when no sentence ends late enough to keep
 * a useful amount of text.
 */
function clampSocialText(text: string, max: number): string {
  if (text.length <= max) return text;
  const slice = text.slice(0, max);
  const lastSentence = Math.max(
    slice.lastIndexOf('. '),
    slice.lastIndexOf('! '),
    slice.lastIndexOf('؟ '),
    slice.lastIndexOf('؛ '),
  );
  // Only honour a sentence break that still leaves most of the budget used;
  // otherwise a description opening with a short sentence would collapse to it.
  if (lastSentence > max * 0.5) return slice.slice(0, lastSentence + 1);
  return `${clampText(text, max - 1)}…`;
}

/**
 * True when `title` already carries the brand (so the root layout's "%s | {brand}"
 * template would duplicate it). Matches the brand as a standalone token, ignoring
 * ZWNJ so "پادیرا" and "پادیرا" compare equal.
 */
function titleContainsBrand(title: string, brand: string | undefined): boolean {
  if (!brand) return false;
  const norm = (s: string) => s.replace(/‌/g, ' ').replace(/\s+/g, ' ').trim();
  return norm(title).includes(norm(brand));
}

function normalizeOtherMeta(other?: Record<string, string | undefined | null>) {
  if (!other) return undefined;
  const entries = Object.entries(other).filter(
    ([key, value]) => Boolean(key) && typeof value === 'string' && value.trim().length > 0,
  ) as Array<[string, string]>;
  if (!entries.length) return undefined;
  return Object.fromEntries(entries);
}

export async function generatePageMetadata({
  slug,
  entitySeo,
  categorySeo,
  defaults,
  other,
}: GenerateMetadataInput): Promise<GenerateMetadataResult> {
  const siteInfoPromise = loadSiteInfo();
  const seoPromise = resolveSeoForRoute({
    slug,
    entitySeo,
    categorySeo,
  });

  const baseUrl = resolveSiteBaseUrl();
  const [siteInfo, resolvedSeo] = await Promise.all([siteInfoPromise, seoPromise]);

  const rawTitle = coalesceText(resolvedSeo.title, defaults?.title);
  const brand = siteInfo?.appName;
  // A title that already carries the brand is emitted `absolute` (the root template
  // won't re-append the brand), so it gets the full TITLE_MAX budget. A templated
  // title must leave room for the " | {brand}" suffix so the *rendered* title still
  // fits TITLE_MAX.
  const titleIsAbsolute = !!rawTitle && titleContainsBrand(rawTitle, brand);
  const titleBudget =
    titleIsAbsolute || !brand ? TITLE_MAX : Math.max(0, TITLE_MAX - ` | ${brand}`.length);
  const title = rawTitle ? clampText(rawTitle, titleBudget) : undefined;
  const rawDescription = coalesceText(resolvedSeo.description, defaults?.description);
  const description = rawDescription ? clampText(rawDescription, DESC_MAX) : undefined;
  // Clamped from the raw text, not from `description`: re-clamping an already
  // truncated string can cut twice and strand a trailing fragment.
  const socialDescription = rawDescription
    ? clampSocialText(rawDescription, OG_DESC_MAX)
    : undefined;
  const canonical = normalizeCanonical(coalesce(resolvedSeo.canonical, defaults?.canonical));
  const noindex = coalesce(resolvedSeo.noindex, defaults?.noindex);

  const resolvedImageId = coalesce(
    toStringId(resolvedSeo.ogImageId),
    toStringId(defaults?.image?.id),
  );
  const resolvedImageUrl = coalesce(
    defaults?.image?.url ?? undefined,
    resolvedImageId ? buildMediaUrl(resolvedImageId, baseUrl ?? undefined) : undefined,
  );
  const imageAlt = coalesce(defaults?.image?.alt, title, siteInfo?.appName);

  const metadata: Metadata = {};

  if (title) {
    // The root layout applies a "%s | {brand}" title template. If this page's title
    // already contains the brand (e.g. the homepage override), emit it as `absolute`
    // so the template doesn't append the brand a second time — otherwise let the
    // template add it as usual. (Budget was reserved above accordingly.)
    metadata.title = titleIsAbsolute ? { absolute: title } : title;
  }

  if (description) {
    metadata.description = description;
  }

  if (canonical) {
    metadata.alternates = { canonical };
  }

  if (typeof noindex === 'boolean') {
    metadata.robots = {
      index: !noindex,
      follow: true,
    };
  }

  metadata.openGraph = {
    title: title ?? undefined,
    description: socialDescription ?? undefined,
    url: canonical ?? baseUrl?.toString(),
    siteName: siteInfo?.appName ?? title ?? undefined,
    images: resolvedImageUrl
      ? [
          {
            url: resolvedImageUrl,
            alt: imageAlt ?? undefined,
          },
        ]
      : undefined,
  };

  metadata.twitter = {
    card: resolvedImageUrl ? 'summary_large_image' : 'summary',
    title: title ?? undefined,
    description: socialDescription ?? undefined,
    images: resolvedImageUrl ? [resolvedImageUrl] : undefined,
  };

  if (baseUrl) {
    metadata.metadataBase = baseUrl;
  }

  const normalizedOther = normalizeOtherMeta(other);
  if (normalizedOther) {
    metadata.other = normalizedOther;
  }

  return {
    metadata,
    jsonLd: resolvedSeo.jsonLd,
  };
}
