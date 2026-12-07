import type { MarketplaceCapabilities, MarketplaceCapabilitySnapshot } from './capabilities';
import type { ProductCreationDestination, ProductCreationFailure } from './index';
import type { ProductCreationOperationResult } from './operation';

export type MarketplaceContext = {
  platform: ProductCreationDestination['platform'];
  vendorId: string;
  capabilities: MarketplaceCapabilitySnapshot;
  categories?: unknown[];
  requiredAttributes?: unknown[];
  warnings?: string[];
};

export type MarketplaceValidationResult = {
  valid: boolean;
  issues: Array<{ code: string; path: string; message: string }>;
};

export type MarketplacePreviewResult = {
  valid: boolean;
  payload: Record<string, unknown>;
  warnings?: string[];
  capabilities: MarketplaceCapabilities;
};

export type MarketplaceReadBackResult = {
  verified: boolean;
  targetProductId?: string;
  targetVariantId?: string;
  expected: Record<string, unknown>;
  observed?: Record<string, unknown>;
  status: 'verified' | 'readback_mismatch' | 'pending_reconciliation';
  failure?: ProductCreationFailure;
};

export type MarketplaceProviderMutationResult = {
  accepted: boolean;
  providerRequestId?: string;
  operation?: ProductCreationOperationResult;
  readback?: MarketplaceReadBackResult;
  response?: unknown;
};

export type MarketplaceReconciliationResult = {
  operationId: string;
  status: ProductCreationOperationResult['status'];
  results: MarketplaceReadBackResult[];
};

export type MarketplaceProductAdapter = {
  getCapabilities(input: { vendorId: string }): Promise<MarketplaceCapabilitySnapshot>;
  getContext(input: { vendorId: string; categoryId?: string }): Promise<MarketplaceContext>;
  validate(input: Record<string, unknown>): Promise<MarketplaceValidationResult>;
  preview(input: Record<string, unknown>): Promise<MarketplacePreviewResult>;
  create(input: Record<string, unknown>): Promise<MarketplaceProviderMutationResult>;
  update(input: Record<string, unknown>): Promise<MarketplaceProviderMutationResult>;
  readBack(input: Record<string, unknown>): Promise<MarketplaceReadBackResult>;
  reconcile(input: Record<string, unknown>): Promise<MarketplaceReconciliationResult>;
  classifyError(input: {
    status?: number;
    error?: unknown;
    readbackMismatch?: boolean;
  }): ProductCreationFailure;
};
