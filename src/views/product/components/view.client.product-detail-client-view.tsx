'use client';
import MobilePurchaseBar from './MobilePurchaseBar';
import PdpSection from './PdpSection';
import ProductBreadcrumb from './ProductBreadcrumb';
import ProductDescription from './ProductDescription';
import ProductMainGrid from './ProductMainGrid';
import ProductPolicyBox from './ProductPolicyBox';
import ProductQuestions from './ProductQuestions';
import ProductResultDialogs from './ProductResultDialogs';
import ProductReviews from './ProductReviews';
import ProductSectionStack from './ProductSectionStack';
import ProductTitleBlock from './ProductTitleBlock';
import ProductVideo from './ProductVideo';
import StockNotifyForm from './StockNotifyForm';

import type { useProductDetailClientController } from './view.client.product-detail-client-controller';

type Model = ReturnType<typeof useProductDetailClientController>;

const scrollToNotify = () => {
  document.getElementById('stock-notify')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
};

/** Product with no sellable variants at all — nothing to price, choose or buy. */
function EmptyProductView({ model }: { model: Model }) {
  const { product, reviews, reviewStats } = model;
  return (
    <div className="flex flex-col gap-4">
      <ProductBreadcrumb categories={product.categories} title={product.title} />
      <PdpSection>
        <ProductTitleBlock
          title={product.title}
          brand={product.brand}
          reviewStats={reviewStats}
          questionCount={product.questions?.length ?? 0}
        />
      </PdpSection>
      <section className="flex flex-col items-center gap-3 rounded-xl border bg-card p-6 text-center sm:p-10">
        <h2 className="text-[17px] font-extrabold">این محصول فعلاً ناموجود است</h2>
        <p className="max-w-xl text-sm leading-7 text-muted-foreground">
          به‌زودی موجود می‌شود؛ لطفاً بعداً دوباره سر بزنید یا با پشتیبانی تماس بگیرید.
        </p>
        <StockNotifyForm
          productId={product.id}
          productSlug={product.slug}
          productTitle={product.title}
          currentPrice={0}
        />
      </section>
      <ProductPolicyBox guarantee={product.guarantee} horizontal />
      <ProductVideo url={product.videoUrl} title={product.title} />
      <ProductDescription
        description={product.description}
        descriptionHtml={product.descriptionHtml}
      />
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
    </div>
  );
}

export function renderProductDetailClient(model: Model) {
  const {
    product,
    storeName,
    hasVariants,
    effectiveVariant,
    isPerUnit,
    inStock,
    cartVariantMessages,
    showSuc,
    setShowSuc,
    handleAddToCart,
  } = model;

  if (!hasVariants) {
    return <EmptyProductView model={model} />;
  }

  return (
    <>
      <ProductBreadcrumb categories={product.categories} title={product.title} />

      <ProductMainGrid model={model} storeName={storeName} onNotify={scrollToNotify} />

      {cartVariantMessages.length > 0 && (
        <div role="status" className="mt-4 flex flex-col gap-1 rounded-lg bg-success/10 p-3">
          {cartVariantMessages.map(({ variantId, text }) => (
            <p key={variantId} className="text-[13px] text-success">
              {text.replace(/\| weightGrams [0-9]+/g, '')}
            </p>
          ))}
        </div>
      )}

      <ProductSectionStack model={model} />

      <MobilePurchaseBar
        price={effectiveVariant?.finalPrice}
        inStock={inStock}
        isPerUnit={isPerUnit}
        unitOfMeasure={effectiveVariant?.unitOfMeasure}
        onAddToCart={handleAddToCart}
        onNotify={scrollToNotify}
      />

      <ProductResultDialogs showSuccess={showSuc} onCloseSuccess={() => setShowSuc(false)} />
    </>
  );
}
