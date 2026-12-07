import { describe, expect, it } from 'vitest';
import { marketplaceAgentTargetHash } from '@/services/ai/marketplace-agent-approval';

describe('marketplace agent approval target binding', () => {
  it('is stable for object key order and changes when destinations change', () => {
    const first = marketplaceAgentTargetHash({
      draftId: 'draft-1',
      action: 'product_creation.submit',
      destinations: [{ platform: 'digikala', vendorId: 'vendor-1' }],
    });
    const reordered = marketplaceAgentTargetHash({
      action: 'product_creation.submit',
      destinations: [{ vendorId: 'vendor-1', platform: 'digikala' }],
      draftId: 'draft-1',
    });
    const changed = marketplaceAgentTargetHash({
      draftId: 'draft-1',
      action: 'product_creation.submit',
      destinations: [{ platform: 'basalaam', vendorId: 'vendor-1' }],
    });
    expect(reordered).toBe(first);
    expect(changed).not.toBe(first);
  });
});
