export function variantSiteHref(slug: string, variantId: string) {
  return `/product/${encodeURIComponent(slug)}?variantId=${encodeURIComponent(variantId)}`;
}

export function digikalaVariantHref(productId: number, variantId?: number) {
  const base = `https://seller.digikala.com/pwa/product/${encodeURIComponent(String(productId))}/variant`;
  return variantId ? `${base}/${encodeURIComponent(String(variantId))}` : base;
}
