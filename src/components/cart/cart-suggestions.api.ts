import axios from 'axios';
import type { UpsellProduct, UpsellProductResponse } from './cart-page-types';

type RecommendationEvent = {
  event: 'impression' | 'click' | 'add';
  algo: 'copurchase' | 'category' | 'curated' | 'explicit_bundle';
  productId: string;
};

export async function logCartRecommendationEvents(
  events: RecommendationEvent[],
  cartProductIdsKey: string,
) {
  if (!events.length) return;
  const contextProductIds = cartProductIdsKey ? cartProductIdsKey.split(',').slice(0, 30) : [];
  await axios.post('/api/cart/suggestions/events', {
    events: events.map((event) => ({ ...event, source: 'cart', contextProductIds })),
  });
}

export async function loadCartSuggestions(cartProductIdsKey: string): Promise<UpsellProduct[]> {
  const cartParam = cartProductIdsKey ? `&cart=${encodeURIComponent(cartProductIdsKey)}` : '';
  const response = await axios.get<UpsellProductResponse>(
    `/api/cart/suggestions?limit=20${cartParam}`,
    { headers: { 'Cache-Control': 'no-store' } },
  );
  const products = response.data?.products;
  return Array.isArray(products)
    ? products.filter(
        (product): product is UpsellProduct =>
          Boolean(product?.line) && typeof product.line.variantId === 'string',
      )
    : [];
}
