import { describe, expect, it } from 'vitest';
import {
  buildMarketplaceCapabilitySnapshot,
  canCreateMarketplaceProduct,
  getMarketplaceCapabilities,
  normalizeMarketplacePrice,
  normalizeMarketplaceSupplierCode,
} from '@/domain/product-creation';

describe('marketplace product-creation capabilities', () => {
  it('keeps Snapp product creation disabled until an official create contract exists', () => {
    const capabilities = getMarketplaceCapabilities('snapp');

    expect(capabilities.canCreateProduct).toBe(false);
    expect(capabilities.canUpdateProduct).toBe(true);
    expect(capabilities.requiresReadback).toBe(true);
    expect(canCreateMarketplaceProduct(capabilities)).toBe(false);
  });

  it('declares Basalam product prices in rial to match its creation contract', () => {
    expect(getMarketplaceCapabilities('basalaam').priceUnit).toBe('rial');
  });

  it('normalizes Persian price digits and converts explicit toman/rial units', () => {
    expect(normalizeMarketplacePrice('۱٬۲۵۰', 'toman', 'rial')).toBe(12500);
    expect(normalizeMarketplacePrice('۱۲۵۰', 'toman', 'rial')).toBe(12500);
    expect(normalizeMarketplacePrice('۱۲۵۰۰', 'rial', 'toman')).toBe(1250);
  });

  it('normalizes supplier codes without dropping leading zeros', () => {
    expect(normalizeMarketplaceSupplierCode(' ۰۰۶ - ۰۰۰۳۴۰ ')).toBe('006-000340');
  });

  it('records a capability snapshot with the vendor and source', () => {
    expect(
      buildMarketplaceCapabilitySnapshot({
        platform: 'basalaam',
        vendorId: ' vendor-1 ',
        source: 'probe',
        observedAt: '2026-11-08T00:00:00.000Z',
      }),
    ).toMatchObject({
      platform: 'basalaam',
      vendorId: 'vendor-1',
      source: 'probe',
      supportsBulkActions: true,
      observedAt: '2026-11-08T00:00:00.000Z',
    });
  });
});
