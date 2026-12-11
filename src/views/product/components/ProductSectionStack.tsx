'use client';

import ProductBundle from './ProductBundle';
import ProductDescription from './ProductDescription';
import ProductMarketplaceAvailabilityPanel from './ProductMarketplaceAvailability';
import ProductPriceHistory from './ProductPriceHistory';
import ProductQuestions from './ProductQuestions';
import ProductReviews from './ProductReviews';
import ProductSectionNav, { type ProductSectionLink } from './ProductSectionNav';
import ProductSpecsTable from './ProductSpecsTable';
import ProductVariantMatrix from './ProductVariantMatrix';
import ProductVideo from './ProductVideo';
import type { useProductDetailClientController } from './view.client.product-detail-client-controller';

type Model = ReturnType<typeof useProductDetailClientController>;

const SECTION_LINKS: ProductSectionLink[] = [
  { id: 'product-specs', label: 'مشخصات' },
  { id: 'product-description', label: 'معرفی' },
  { id: 'product-reviews', label: 'نظرات' },
  { id: 'product-questions', label: 'پرسش و پاسخ' },
];

/** Content sections below the main product grid. */
export default function ProductSectionStack({ model }: { model: Model }) {
  const { product, isAdmin, reviews, reviewStats, effectiveVariant, variantAttributes } = model;

  return (
    <div className="mt-3 md:mt-4">
      <ProductSectionNav sections={SECTION_LINKS} />

      <div className="mt-2 flex flex-col gap-2">
        <ProductSpecsTable
          variant={effectiveVariant}
          brand={product.brand}
          categoryName={product.categories.at(-1)?.name}
          productTypeName={product.productTypeName}
          productAttributes={product.productAttributeEntries}
          guarantee={product.guarantee}
        />

        <ProductDescription
          description={product.description}
          descriptionHtml={product.descriptionHtml}
        />

        <ProductVideo url={product.videoUrl} title={product.title} />

        <ProductPriceHistory
          history={product.priceHistory}
          currentPrice={effectiveVariant?.finalPrice}
        />

        <ProductBundle productId={product.id} />

        <ProductReviews
          reviews={reviews}
          reviewStats={reviewStats}
          reviewSummary={product.reviewSummary}
        />

        <ProductQuestions
          productId={product.id}
          productSlug={product.slug}
          productTitle={product.title}
          questions={product.questions}
        />

        {isAdmin && product.marketplaceAvailability?.length ? (
          <ProductMarketplaceAvailabilityPanel items={product.marketplaceAvailability} />
        ) : null}

        {isAdmin ? (
          <ProductVariantMatrix variants={product.variants} variantAttributes={variantAttributes} />
        ) : null}
      </div>
    </div>
  );
}
