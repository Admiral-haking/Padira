'use client';
import { Stack, Typography } from '@mui/material';
import { colorHexForName } from '@/services/catalog/product-color';

import { pdpCardSx } from '../pdp-tokens';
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
    <Stack spacing={2}>
      <ProductBreadcrumb categories={product.categories} title={product.title} />
      <PdpSection>
        <ProductTitleBlock
          title={product.title}
          brand={product.brand}
          reviewStats={reviewStats}
          questionCount={product.questions?.length ?? 0}
        />
      </PdpSection>
      <Stack
        alignItems="center"
        spacing={1.5}
        sx={{ ...pdpCardSx, p: { xs: 3, sm: 5 }, textAlign: 'center' }}
      >
        <Typography component="h2" sx={{ fontSize: 17, fontWeight: 800 }}>
          این محصول فعلاً ناموجود است
        </Typography>
        <Typography sx={{ fontSize: 13.5, color: 'text.secondary' }}>
          به‌زودی موجود می‌شود؛ لطفاً بعداً دوباره سر بزنید یا با پشتیبانی تماس بگیرید.
        </Typography>
        <StockNotifyForm
          productId={product.id}
          productSlug={product.slug}
          productTitle={product.title}
          currentPrice={0}
        />
      </Stack>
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
    </Stack>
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
        <Stack
          role="status"
          spacing={0.5}
          sx={{
            mt: 2,
            p: 1.5,
            borderRadius: 1,
            bgcolor: 'rgba(var(--mui-palette-success-mainChannel) / 0.1)',
          }}
        >
          {cartVariantMessages.map(({ variantId, text }) => (
            <Typography key={variantId} sx={{ fontSize: 13, color: 'success.main' }}>
              {text.replace(/\| weightGrams [0-9]+/g, '')}
            </Typography>
          ))}
        </Stack>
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
