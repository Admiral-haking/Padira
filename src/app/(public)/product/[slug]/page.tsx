import type { Metadata } from 'next';
import { resolveStoreName } from '@/services/settings/storeName';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';

import ProductView from '@/views/product';
import TorobProductSnapshot from '@/views/product/torob-snapshot';
import { generatePageMetadata } from '@/services/seo/metadataGenerator';
import { loadProductDetail, loadProductMetadata } from '@/views/product/data';

type ProductPageProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const TOROB_CRAWLER_RE = /torob|zarebin/i;

// `storeName` is a parameter, not a constant: both repos share this file, so a
// hard-coded brand here put the OTHER store's name in the meta description of
// every product page — the single most-indexed text on the site.
function buildProductMetaDescription(
  product: {
    title: string;
    description?: string;
    productPrice?: number;
    hasInventory: boolean;
  },
  storeName: string,
): string {
  const rawDescription = product.description
    ?.replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (rawDescription && rawDescription.length >= 80) {
    return rawDescription;
  }

  const pricePart =
    typeof product.productPrice === 'number' && product.productPrice > 0
      ? ` قیمت به‌روز: ${product.productPrice.toLocaleString('fa-IR')} تومان.`
      : '';
  const stockPart = product.hasInventory
    ? ' موجود برای سفارش آنلاین.'
    : ' وضعیت موجودی را بررسی کنید.';

  return `خرید ${product.title} از فروشگاه ${storeName}؛ مشاهده مشخصات، تصاویر، قیمت و امکان مقایسه مدل‌ها.${pricePart}${stockPart}`;
}

function shouldRenderTorobSnapshot(userAgent: string | null): boolean {
  return TOROB_CRAWLER_RE.test(userAgent ?? '');
}

export async function generateMetadata({
  params,
}: Pick<ProductPageProps, 'params'>): Promise<Metadata> {
  const { slug } = await params;
  if (!slug) {
    notFound();
  }

  const product = await loadProductMetadata(slug);
  if (!product) {
    notFound();
  }

  // Torob only wants old_price when there is a genuine discount (old > current).
  // Emitting old == current makes the crawler treat the data as inconsistent.
  const hasDiscount =
    typeof product.productOldPrice === 'number' &&
    typeof product.productPrice === 'number' &&
    product.productOldPrice > product.productPrice;

  const otherMeta: Record<string, string | undefined> = {
    product_id: product.id,
    product_name: product.title,
    product_price:
      typeof product.productPrice === 'number' ? String(product.productPrice) : undefined,
    product_old_price: hasDiscount ? String(product.productOldPrice) : undefined,
    availability: product.hasInventory ? 'instock' : 'outofstock',
    guarantee: product.guarantee,
  };

  const { metadata } = await generatePageMetadata({
    slug: `/product/${slug}`,
    defaults: {
      title: product.seoTitle || product.title,
      description:
        product.seoDescription || buildProductMetaDescription(product, await resolveStoreName()),
      canonical: `/product/${product.slug}`,
      // Emit og:image as the REAL product photo on our own domain. Torob reads the
      // product image from og:image and rejects the product when it's absent, so
      // set the actual product image explicitly here.
      image: product.imageFileId ? { id: product.imageFileId } : undefined,
    },
    other: otherMeta,
  });

  return metadata;
}

export default async function Page({ params, searchParams }: ProductPageProps) {
  const { slug } = await params;
  if (!slug) {
    notFound();
  }
  const resolvedSearchParams = await searchParams;
  const requestHeaders = await headers();
  if (shouldRenderTorobSnapshot(requestHeaders.get('user-agent'))) {
    return <TorobProductSnapshot slug={slug} />;
  }

  // Validate the product before rendering the async view. If ProductView discovers
  // the missing product after streaming begins, Next can return a 200 response
  // containing an internal 404 marker. Google then treats deleted/invalid product
  // URLs as duplicate low-value pages instead of clean 404s.
  const product = await loadProductDetail(slug);
  if (!product) {
    notFound();
  }

  return <ProductView slug={slug} searchParams={resolvedSearchParams} />;
}
