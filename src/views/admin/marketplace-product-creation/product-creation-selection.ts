import type { ProductCreationDestination } from '@/services/marketplace/product-creation/orchestration-contract';
import {
  getMarketplaceCapabilities,
  type MarketplaceCapabilitySnapshot,
} from '@/domain/product-creation';
import type { ProductCreationPlatform } from './use-product-creation-form-state';

export type ProductCreationDestinationSelectionState = {
  platform: ProductCreationPlatform;
  vendorId: string;
  categoryId: string;
  productTypeId: string;
  brandId: string;
  categoryQuery: string;
  destinations: ProductCreationDestination[];
};

/**
 * The creation workflow must never let an operator enter a destination that
 * can only update existing catalogue rows. A capability response for another
 * platform is deliberately ignored so a stale request cannot enable SnappShop.
 */
export function isProductCreationPlatformSelectable(
  platform: ProductCreationPlatform,
  capability?: MarketplaceCapabilitySnapshot,
): boolean {
  const effectiveCapability =
    capability?.platform === platform ? capability : getMarketplaceCapabilities(platform);
  return effectiveCapability.canCreateProduct === true;
}

export function selectProductCreationPlatform(
  state: ProductCreationDestinationSelectionState,
  platform: ProductCreationPlatform,
): ProductCreationDestinationSelectionState {
  return {
    ...state,
    platform,
    vendorId: '',
    categoryId: '',
    productTypeId: '',
    brandId: '',
    categoryQuery: '',
    destinations: [],
  };
}

export function selectProductCreationVendor(
  state: ProductCreationDestinationSelectionState,
  vendorId: string,
): ProductCreationDestinationSelectionState {
  return {
    ...state,
    vendorId,
    categoryId: '',
    productTypeId: '',
    categoryQuery: '',
    destinations: [],
  };
}

export function selectProductCreationCategory(
  state: ProductCreationDestinationSelectionState,
  categoryId: string,
): ProductCreationDestinationSelectionState {
  return {
    ...state,
    categoryId,
    productTypeId: '',
    destinations: [],
  };
}
