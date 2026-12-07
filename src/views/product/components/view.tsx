import type { ProductDetailData } from '../data';
import ProductDetailClient from './view.client';

export default function ProductDetailView({
  product,
  initialVariantId,
  storeName,
}: {
  product: ProductDetailData;
  initialVariantId?: string;
  storeName: string;
}) {
  return (
    <ProductDetailClient
      product={product}
      initialVariantId={initialVariantId}
      storeName={storeName}
    />
  );
}
