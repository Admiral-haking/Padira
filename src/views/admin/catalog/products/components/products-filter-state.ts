export type ProductFilterUpdates = {
  q?: string;
  status?: string[];
  productTypeId?: string;
};

/** Build the products-list URL without coupling query rules to the view. */
export function buildProductsFilterUrl(
  current: Iterable<[string, string]>,
  updates: ProductFilterUpdates,
): string {
  const params = new URLSearchParams(Array.from(current));
  params.delete('page');

  if (updates.q !== undefined) {
    const query = updates.q.trim();
    if (query) params.set('q', query);
    else params.delete('q');
  }
  if (updates.status !== undefined) {
    params.delete('status');
    updates.status.forEach((value) => params.append('status', value));
  }
  if (updates.productTypeId !== undefined) {
    if (updates.productTypeId) params.set('productTypeId', updates.productTypeId);
    else params.delete('productTypeId');
  }

  const query = params.toString();
  return query ? `/admin/catalog/products?${query}` : '/admin/catalog/products';
}
