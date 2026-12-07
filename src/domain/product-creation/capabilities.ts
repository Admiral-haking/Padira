import type { ProductCreationPlatform } from './index';

export type ProductCreationPriceUnit = 'toman' | 'rial' | 'provider_defined';

export type MarketplaceCapabilities = {
  canCreateProduct: boolean;
  canUpdateProduct: boolean;
  canUpdateVariant: boolean;
  canReadCatalog: boolean;
  canReadOrders: boolean;
  canReadShipments: boolean;
  supportsBulkActions: boolean;
  supportsWebhooks: boolean;
  priceUnit: ProductCreationPriceUnit;
  requiresReadback: boolean;
};

export type MarketplaceCapabilitySnapshot = MarketplaceCapabilities & {
  platform: ProductCreationPlatform;
  vendorId: string;
  observedAt: string;
  source: 'configured' | 'probe' | 'cache';
};

const CAPABILITIES: Record<ProductCreationPlatform, MarketplaceCapabilities> = {
  digikala: {
    canCreateProduct: true,
    canUpdateProduct: true,
    canUpdateVariant: true,
    canReadCatalog: true,
    canReadOrders: true,
    canReadShipments: false,
    supportsBulkActions: false,
    supportsWebhooks: true,
    priceUnit: 'toman',
    requiresReadback: true,
  },
  basalaam: {
    canCreateProduct: true,
    canUpdateProduct: true,
    canUpdateVariant: true,
    canReadCatalog: true,
    canReadOrders: true,
    canReadShipments: true,
    supportsBulkActions: true,
    supportsWebhooks: true,
    // Basalam's product-creation payload and read-back use rial amounts.
    priceUnit: 'rial',
    requiresReadback: true,
  },
  snapp: {
    canCreateProduct: false,
    canUpdateProduct: true,
    canUpdateVariant: true,
    canReadCatalog: true,
    canReadOrders: true,
    canReadShipments: false,
    supportsBulkActions: false,
    supportsWebhooks: false,
    priceUnit: 'provider_defined',
    requiresReadback: true,
  },
  tapin: {
    canCreateProduct: false,
    canUpdateProduct: false,
    canUpdateVariant: false,
    canReadCatalog: false,
    canReadOrders: false,
    canReadShipments: true,
    supportsBulkActions: false,
    supportsWebhooks: false,
    priceUnit: 'provider_defined',
    requiresReadback: true,
  },
  other: {
    canCreateProduct: false,
    canUpdateProduct: false,
    canUpdateVariant: false,
    canReadCatalog: false,
    canReadOrders: false,
    canReadShipments: false,
    supportsBulkActions: false,
    supportsWebhooks: false,
    priceUnit: 'provider_defined',
    requiresReadback: true,
  },
};

export function getMarketplaceCapabilities(
  platform: ProductCreationPlatform,
): MarketplaceCapabilities {
  return { ...CAPABILITIES[platform], ...(CAPABILITIES[platform] ? {} : CAPABILITIES.other) };
}

export function buildMarketplaceCapabilitySnapshot(input: {
  platform: ProductCreationPlatform;
  vendorId: string;
  source?: MarketplaceCapabilitySnapshot['source'];
  observedAt?: string;
  overrides?: Partial<MarketplaceCapabilities>;
}): MarketplaceCapabilitySnapshot {
  return {
    ...getMarketplaceCapabilities(input.platform),
    ...input.overrides,
    platform: input.platform,
    vendorId: input.vendorId.trim(),
    observedAt: input.observedAt ?? new Date().toISOString(),
    source: input.source ?? 'configured',
  };
}

export function normalizeMarketplacePrice(
  value: unknown,
  from: ProductCreationPriceUnit,
  to: ProductCreationPriceUnit,
): number | undefined {
  const normalized = String(value ?? '')
    .replace(/[۰-۹]/g, (digit) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)))
    .replace(/[٬,،\s]/g, '');
  const numeric = Number(normalized);
  if (!Number.isFinite(numeric) || numeric < 0) return undefined;
  if (from === to || from === 'provider_defined' || to === 'provider_defined')
    return Math.round(numeric);
  if (from === 'toman' && to === 'rial') return Math.round(numeric * 10);
  if (from === 'rial' && to === 'toman') return Math.round(numeric / 10);
  return Math.round(numeric);
}

export function normalizeMarketplaceSupplierCode(value: unknown): string {
  return String(value ?? '')
    .normalize('NFKC')
    .replace(/[۰-۹]/g, (digit) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)))
    .trim()
    .replace(/\s+/g, '')
    .toUpperCase();
}

export function canCreateMarketplaceProduct(snapshot: MarketplaceCapabilities): boolean {
  return snapshot.canCreateProduct === true;
}
