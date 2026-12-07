'use client';
import type { ProductDetailData } from '../data';
import { useProductDetailClientController } from './view.client.product-detail-client-controller';
import { renderProductDetailClient } from './view.client.product-detail-client-view';

export default function ProductDetailClient({
  product,
  initialVariantId,
  storeName,
}: {
  product: ProductDetailData;
  initialVariantId?: string;
  storeName: string;
}) {
  const model = useProductDetailClientController({ product, initialVariantId, storeName });
  return renderProductDetailClient(model);
}
