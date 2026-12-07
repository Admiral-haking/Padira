import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { ENV_REQUIREMENTS } from '@/settings/site-config/env-presets';

const voiceKeys = [
  'VOICE_GATEWAY_ENABLED',
  'VOICE_GATEWAY_URL',
  'VOICE_GATEWAY_SITE_KEY',
  'VOICE_GATEWAY_SHARED_SECRET',
  'VOICE_GATEWAY_CALLBACK_SECRET',
  'VOICE_GATEWAY_ALLOW_INSECURE_LOCAL',
  'FARATAMAS_ENABLED',
  'FARATAMAS_API_BASE_URL',
  'FARATAMAS_API_KEY',
  'FARATAMAS_WEBHOOK_SECRET',
  'FARATAMAS_FROM',
  'FARATAMAS_REQUEST_TIMEOUT_MS',
];

describe('voice configuration registry', () => {
  it('exposes every site-side voice setting in one categorized registry', () => {
    const requirements = new Map(ENV_REQUIREMENTS.map((item) => [item.key, item]));

    for (const key of voiceKeys) {
      expect(requirements.get(key), key).toBeDefined();
      expect(requirements.get(key)?.category, key).toBe('voice');
      expect(requirements.get(key)?.group, key).toBe('voice');
    }
  });

  it('marks every voice credential as secret and site-editable', () => {
    const requirements = new Map(ENV_REQUIREMENTS.map((item) => [item.key, item]));

    expect(requirements.get('VOICE_GATEWAY_SHARED_SECRET')?.secret).toBe(true);
    expect(requirements.get('VOICE_GATEWAY_CALLBACK_SECRET')?.secret).toBe(true);
    expect(requirements.get('FARATAMAS_API_KEY')?.secret).toBe(true);
    expect(requirements.get('FARATAMAS_WEBHOOK_SECRET')?.secret).toBe(true);
    expect(requirements.get('ASTERISK_ARI_PASSWORD')?.secret).toBe(true);
    expect(requirements.get('NEXFON_SIP_PASSWORD')?.secret).toBe(true);
    expect(requirements.get('ASTERISK_ARI_PASSWORD')?.siteEditable).toBe(true);
    expect(requirements.get('NEXFON_SIP_PASSWORD')?.siteEditable).toBe(true);
  });

  it('registers every key declared by the site env example', () => {
    const requirements = new Set(ENV_REQUIREMENTS.map((item) => item.key));
    const example = readFileSync(new URL('../.env.example', import.meta.url), 'utf8');
    const declared = [...example.matchAll(/^([A-Z][A-Z0-9_]*)=/gm)].map((match) => match[1]);

    expect(declared.filter((key) => !requirements.has(key))).toEqual([]);
  });
});
