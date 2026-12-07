import { afterEach, describe, expect, it } from 'vitest';
import {
  isSnappAdminMutationAllowed,
  isSnappAutomaticSyncEnabled,
} from '@/services/snapp/automatic-sync-policy';

const originalSiteKey = process.env.SITE_SETTINGS_KEY;
const originalMarketplaceFlag = process.env.MARKETPLACE_INTEGRATIONS_ENABLED;
const originalAutomaticFlag = process.env.SNAPP_AUTOMATIC_SYNC_ENABLED;

afterEach(() => {
  process.env.SITE_SETTINGS_KEY = originalSiteKey;
  process.env.MARKETPLACE_INTEGRATIONS_ENABLED = originalMarketplaceFlag;
  process.env.SNAPP_AUTOMATIC_SYNC_ENABLED = originalAutomaticFlag;
});

describe('Snapp mutation policy', () => {
  it('keeps automatic Snapp writes disabled by default', () => {
    process.env.SITE_SETTINGS_KEY = 'ghalb-dovom';
    delete process.env.SNAPP_AUTOMATIC_SYNC_ENABLED;

    expect(isSnappAutomaticSyncEnabled()).toBe(false);
    expect(isSnappAdminMutationAllowed()).toBe(true);
  });

  it('does not allow an environment flag to re-enable automatic writes', () => {
    process.env.SITE_SETTINGS_KEY = 'ghalb-dovom';
    process.env.SNAPP_AUTOMATIC_SYNC_ENABLED = 'true';

    expect(isSnappAutomaticSyncEnabled()).toBe(false);
  });

  it('blocks every Snapp connection and mutation for Saraye Hamid', () => {
    process.env.SITE_SETTINGS_KEY = 'saraye-hamid';
    process.env.MARKETPLACE_INTEGRATIONS_ENABLED = 'true';
    process.env.SNAPP_AUTOMATIC_SYNC_ENABLED = 'true';

    expect(isSnappAutomaticSyncEnabled()).toBe(false);
    expect(isSnappAdminMutationAllowed()).toBe(false);
  });
});
