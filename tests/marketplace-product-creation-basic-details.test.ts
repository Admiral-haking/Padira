import { describe, expect, it } from 'vitest';

import { getProductCreationDetailsView } from '@/views/admin/marketplace-product-creation/ProductCreationBasicDetails';

describe('marketplace product creation basic details', () => {
  it('keeps the primary form small and moves marketplace fields behind optional details', () => {
    expect(getProductCreationDetailsView('digikala')).toMatchObject({
      showMarketplaceDetails: true,
      showBasalamPricing: false,
      showModelField: true,
      primaryFields: ['name', 'model', 'description'],
    });
  });

  it('shows only the provider-specific pricing section for basalam', () => {
    expect(getProductCreationDetailsView('basalaam')).toMatchObject({
      showMarketplaceDetails: false,
      showBasalamPricing: true,
      showModelField: false,
      primaryFields: ['name', 'description'],
    });
  });

  it('does not expose irrelevant creation fields for unsupported snapp creation', () => {
    expect(getProductCreationDetailsView('snapp')).toMatchObject({
      showMarketplaceDetails: false,
      showBasalamPricing: false,
      showModelField: false,
      primaryFields: ['name', 'description'],
    });
  });
});
