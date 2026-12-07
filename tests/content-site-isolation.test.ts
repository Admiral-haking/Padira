import { describe, expect, it } from 'vitest';

import {
  SITE_KEYS,
  scopedSiteRecord,
  siteRecordVisibilityFilter,
} from '@/services/settings/siteScope';

describe('storefront-owned content isolation', () => {
  it('never exposes unowned legacy content to every storefront', () => {
    expect(siteRecordVisibilityFilter(SITE_KEYS.sarayeHamid)).toEqual({
      siteKey: SITE_KEYS.sarayeHamid,
    });
    expect(siteRecordVisibilityFilter(SITE_KEYS.ghalbDovom)).toEqual({
      siteKey: SITE_KEYS.ghalbDovom,
    });
  });

  it('combines the content query with exactly one storefront owner', () => {
    expect(scopedSiteRecord({ status: 'published' }, SITE_KEYS.sarayeHamid)).toEqual({
      $and: [{ status: 'published' }, { siteKey: SITE_KEYS.sarayeHamid }],
    });
  });
});
