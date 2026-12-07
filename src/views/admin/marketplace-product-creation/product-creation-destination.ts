import type { ProductCreationDestination } from '@/services/marketplace/product-creation/orchestration-contract';

export type ProductCreationDestinationSelection = ProductCreationDestination;

export function productCreationDestinationKey(destination: ProductCreationDestinationSelection) {
  return [
    destination.platform,
    String(destination.vendorId).trim(),
    String(destination.categoryId).trim(),
  ].join(':');
}

export function canAddProductCreationDestination(
  destination: Partial<ProductCreationDestinationSelection>,
): destination is ProductCreationDestinationSelection {
  return Boolean(
    destination.platform &&
    String(destination.vendorId || '').trim() &&
    String(destination.categoryId || '').trim(),
  );
}

export function buildProductCreationSubmitDestinations(
  primary: ProductCreationDestinationSelection,
  additional: ProductCreationDestinationSelection[] = [],
): ProductCreationDestinationSelection[] {
  const seen = new Set<string>();
  return [primary, ...additional].flatMap((destination) => {
    if (!canAddProductCreationDestination(destination)) return [];
    const normalized = {
      platform: destination.platform,
      vendorId: String(destination.vendorId).trim(),
      categoryId: String(destination.categoryId).trim(),
    } satisfies ProductCreationDestinationSelection;
    const key = productCreationDestinationKey(normalized);
    if (seen.has(key)) return [];
    seen.add(key);
    return [normalized];
  });
}
