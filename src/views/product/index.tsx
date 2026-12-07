import { Box, Container } from '@mui/material';
import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import ProductDetailView from './components/view';
import ProductFaq from './components/ProductFaq';
import ProductShoppingLinks from './components/ProductShoppingLinks';
import SimilarProducts from './components/similar';
import type { ProductDetailData } from './data';
import { loadProductDetail } from './data';
import { resolveSiteBaseUrl, toAbsoluteUrl } from '@/seo/utils/url';
import { resolveSeoForRoute } from '@/services/seo/metaResolve';
import { resolveStoreName } from '@/services/settings/storeName';
import { buildFaqJsonLd } from '@/components/seo/faq-json-ld';

const PRICE_CURRENCY = 'IRR';

function serializeJsonLd(value: unknown): string | null {
  if (!value) return null;
  try {
    return JSON.stringify(value).replace(/</g, '\\u003c');
  } catch {
    return null;
  }
}

function sanitizeDescription(value?: string | null): string | undefined {
  if (!value) {
    return undefined;
  }
  const normalized = value
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return normalized.length > 0 ? normalized : undefined;
}

function formatPriceValue(value: number): string {
  if (Number.isInteger(value)) {
    return value.toString();
  }
  const rounded = Math.round(value * 100) / 100;
  return rounded.toFixed(2);
}

function collectProductImageUrls(product: ProductDetailData, base?: URL): string[] {
  const urls = new Set<string>();
  product.variants.forEach((variant) => {
    variant.media?.forEach((media) => {
      const source = media?.fullUrl ?? media?.previewUrl ?? media?.url;
      if (!source) {
        return;
      }
      urls.add(toAbsoluteUrl(source, base));
    });
  });
  return Array.from(urls);
}

type OfferEntry = {
  offer: Record<string, unknown>;
  price: number;
  inStock: boolean;
};

function buildOfferEntries(product: ProductDetailData, productUrl: string): OfferEntry[] {
  const entries: OfferEntry[] = [];
  product.variants.forEach((variant) => {
    const priceValue = Number(variant.finalPrice);
    if (!Number.isFinite(priceValue) || priceValue <= 0) {
      return;
    }
    const normalizedPrice = Math.max(0, priceValue);
    const schemaPrice = normalizedPrice * 10;
    const priceString = formatPriceValue(schemaPrice);
    const inventoryQuantity = Number(variant.inventoryQuantity);
    const inStock = Number.isFinite(inventoryQuantity) ? inventoryQuantity > 0 : false;

    const offer: Record<string, unknown> = {
      '@type': 'Offer',
      price: priceString,
      priceCurrency: PRICE_CURRENCY,
      availability: inStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      url: productUrl,
      itemCondition: 'https://schema.org/NewCondition',
    };

    const sku = variant.sku?.trim();
    if (sku) {
      offer.sku = sku;
    }

    if (variant.offerEndsAt) {
      offer.priceValidUntil = variant.offerEndsAt;
    }

    if (Number.isFinite(inventoryQuantity) && inventoryQuantity >= 0) {
      offer.inventoryLevel = {
        '@type': 'QuantitativeValue',
        value: Math.max(0, Math.floor(inventoryQuantity)),
      };
    }

    entries.push({
      offer,
      price: schemaPrice,
      inStock,
    });
  });
  return entries;
}

function createOffersSchema(entries: OfferEntry[]): unknown {
  if (entries.length === 0) {
    return undefined;
  }
  if (entries.length === 1) {
    return entries[0].offer;
  }

  const prices = entries.map((entry) => entry.price);
  const lowPrice = Math.min(...prices);
  const highPrice = Math.max(...prices);
  const hasStock = entries.some((entry) => entry.inStock);

  return {
    '@type': 'AggregateOffer',
    priceCurrency: PRICE_CURRENCY,
    offerCount: entries.length,
    lowPrice: formatPriceValue(lowPrice),
    highPrice: formatPriceValue(highPrice),
    offers: entries.map((entry) => entry.offer),
    availability: hasStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
  };
}

function createReturnPolicySchema(): Record<string, unknown> {
  return {
    '@type': 'MerchantReturnPolicy',
    applicableCountry: 'IR',
    returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
    merchantReturnDays: 7,
    returnMethod: 'https://schema.org/ReturnByMail',
  };
}

function createShippingDetailsSchema(inStock: boolean): Record<string, unknown> | undefined {
  if (!inStock) {
    return undefined;
  }

  return {
    '@type': 'OfferShippingDetails',
    shippingDestination: {
      '@type': 'DefinedRegion',
      addressCountry: 'IR',
    },
    deliveryTime: {
      '@type': 'ShippingDeliveryTime',
      handlingTime: {
        '@type': 'QuantitativeValue',
        minValue: 1,
        maxValue: 2,
        unitCode: 'DAY',
      },
      transitTime: {
        '@type': 'QuantitativeValue',
        minValue: 2,
        maxValue: 5,
        unitCode: 'DAY',
      },
    },
  };
}

function buildReviewNodes(
  product: ProductDetailData,
  productUrl: string,
): Record<string, unknown>[] {
  return (product.reviews ?? [])
    .filter((review) => typeof review.rating === 'number' && review.rating > 0)
    .slice(0, 8)
    .map((review) => {
      const node: Record<string, unknown> = {
        '@type': 'Review',
        '@id': `${productUrl}#review-${review.id}`,
        reviewRating: {
          '@type': 'Rating',
          ratingValue: review.rating,
          bestRating: 5,
          worstRating: 1,
        },
        author: {
          '@type': 'Person',
          name: review.author?.trim() || 'کاربر فروشگاه',
        },
        datePublished: review.createdAt,
        isPartOf: {
          '@id': productUrl,
        },
      };

      if (review.comment?.trim()) {
        node.reviewBody = review.comment.trim();
      }

      if (review.variantSummary?.trim()) {
        node.name = review.variantSummary.trim();
      }

      return node;
    });
}

export default async function ProductView({
  slug,
  searchParams,
}: {
  slug: string;
  searchParams?: Record<string, string | string[] | undefined>;
}) {
  const product = await loadProductDetail(slug);
  if (!product) {
    notFound();
  }

  const rawVariantParam = searchParams?.variantId ?? searchParams?.variant;
  const initialVariantId = Array.isArray(rawVariantParam) ? rawVariantParam[0] : rawVariantParam;

  const baseUrl = resolveSiteBaseUrl();
  const storeName = await resolveStoreName();
  // Approved FAQ (if any) for this route, to render as a schema.org FAQPage node.
  const routeSeo = await resolveSeoForRoute({ slug: `/product/${product.slug}` }).catch(() => ({}));
  const faqEntries = (routeSeo as { faq?: { question: string; answer: string }[] }).faq ?? [];
  const faqJsonLd = buildFaqJsonLd(faqEntries);
  const productUrl = toAbsoluteUrl(`/product/${product.slug}`, baseUrl);
  const imageUrls = collectProductImageUrls(product, baseUrl ?? undefined);
  const offerEntries = buildOfferEntries(product, productUrl);
  const offersSchema = createOffersSchema(offerEntries);
  const inStock = product.variants.some((variant) => (variant.inventoryQuantity ?? 0) > 0);
  const shippingDetailsSchema = createShippingDetailsSchema(inStock);
  const returnPolicySchema = createReturnPolicySchema();
  const reviewNodes = buildReviewNodes(product, productUrl);
  const categories = (product.categories ?? [])
    .map((category) => category?.name?.trim())
    .filter((value): value is string => Boolean(value));
  const description = sanitizeDescription(product.description);

  const productJsonLd: Record<string, unknown> = {
    '@type': 'Product',
    '@id': productUrl,
    name: product.title,
    url: productUrl,
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': productUrl,
    },
  };

  if (description) {
    productJsonLd.description = description;
  }
  if (imageUrls.length > 0) {
    productJsonLd.image = imageUrls;
  }
  const primarySku = (
    product.variants.find((variant) => (variant.inventoryQuantity ?? 0) > 0) ?? product.variants[0]
  )?.sku?.trim();
  if (primarySku) {
    productJsonLd.sku = primarySku;
  }
  const brand = product.brand?.trim();
  if (brand) {
    productJsonLd.brand = {
      '@type': 'Brand',
      name: brand,
    };
  }
  if (categories.length > 0) {
    productJsonLd.category = categories;
  }
  if (product.reviewStats?.total) {
    productJsonLd.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: product.reviewStats.averageRating.toFixed(1),
      reviewCount: product.reviewStats.total,
      ratingCount: product.reviewStats.total,
      bestRating: 5,
      worstRating: 1,
    };
  }
  if (offersSchema) {
    if (typeof offersSchema === 'object' && offersSchema !== null && !Array.isArray(offersSchema)) {
      const enrichedOffers = { ...offersSchema } as Record<string, unknown>;
      enrichedOffers.hasMerchantReturnPolicy = returnPolicySchema;
      if (shippingDetailsSchema) {
        enrichedOffers.shippingDetails = shippingDetailsSchema;
      }
      productJsonLd.offers = enrichedOffers;
    } else {
      productJsonLd.offers = offersSchema;
    }
  }
  if (reviewNodes.length > 0) {
    productJsonLd.review = reviewNodes;
  }

  const breadcrumbItems = [
    { name: 'صفحه اصلی', url: toAbsoluteUrl('/', baseUrl) },
    { name: 'فروشگاه', url: toAbsoluteUrl('/store', baseUrl) },
    ...product.categories.map((category) => ({
      name: category.name,
      url: toAbsoluteUrl(`/store/${category.path}`, baseUrl),
    })),
    { name: product.title, url: productUrl },
  ];
  const graphNodes: Record<string, unknown>[] = [
    productJsonLd,
    ...reviewNodes,
    ...imageUrls.map((url, index) => ({
      '@type': 'ImageObject',
      '@id': `${productUrl}#image-${index + 1}`,
      url,
      caption: product.title,
      representativeOfPage: index === 0,
    })),
    {
      '@type': 'BreadcrumbList',
      itemListElement: breadcrumbItems.map((item, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: item.name,
        item: item.url,
      })),
    },
  ];
  if (faqJsonLd) {
    // Inside @graph the shared @context lives on the wrapper, so drop the node's own.
    const { '@context': _ignored, ...faqNode } = faqJsonLd;
    graphNodes.push(faqNode as Record<string, unknown>);
  }
  const serializedProductJsonLd = serializeJsonLd({
    '@context': 'https://schema.org',
    '@graph': graphNodes,
  });

  return (
    <>
      <Container
        maxWidth="xl"
        sx={{
          py: { xs: 1.25, sm: 1.5, md: 2.5 },
          px: { xs: 1.5, sm: 2 },
        }}
      >
        <ProductDetailView
          product={product}
          initialVariantId={initialVariantId}
          storeName={storeName}
        />

        <ProductFaq entries={faqEntries} />
        <ProductShoppingLinks product={product} />

        <Suspense
          fallback={
            // Reserve the section's vertical space while it streams in so the
            // similar-products block doesn't push the page down (CLS) on arrival.
            // Roughly heading + one card row; collapses if there are no matches.
            <Box aria-hidden sx={{ mt: { xs: 1.5, md: 2 }, minHeight: { xs: 280, md: 320 } }} />
          }
        >
          <SimilarProducts product={product} searchParams={searchParams} />
        </Suspense>
      </Container>
      {serializedProductJsonLd && (
        <Box
          component="script"
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializedProductJsonLd }}
        />
      )}
    </>
  );
}
