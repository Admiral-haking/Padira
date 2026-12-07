import type { CategoryListItem } from '../../catalog/categories';

type ProductDependencies = {
  categories?: CategoryListItem[];
  types?: unknown[];
  expiresAt: number;
};

let cachedDependencies: ProductDependencies | undefined;

export function getCachedProductDependencies() {
  return cachedDependencies;
}

export function setCachedProductDependencies(dependencies: ProductDependencies) {
  cachedDependencies = dependencies;
}
