import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('axios', () => ({ default: { get: vi.fn() } }));

import axios from 'axios';
import { listFaratamasCalls } from '@/services/faratamas/client';

const original = {
  enabled: process.env.FARATAMAS_ENABLED,
  key: process.env.FARATAMAS_API_KEY,
};

afterEach(() => {
  vi.clearAllMocks();
  if (original.enabled === undefined) delete process.env.FARATAMAS_ENABLED;
  else process.env.FARATAMAS_ENABLED = original.enabled;
  if (original.key === undefined) delete process.env.FARATAMAS_API_KEY;
  else process.env.FARATAMAS_API_KEY = original.key;
});

describe('Faratamas client', () => {
  it('sends the server-only API key and clamps provider pagination', async () => {
    process.env.FARATAMAS_ENABLED = 'true';
    process.env.FARATAMAS_API_KEY = 'server-only-key';
    vi.mocked(axios.get).mockResolvedValueOnce({
      status: 200,
      data: { items: [{ linkedId: 'call-1', direction: 1, status: 1 }], totalCount: 1 },
    } as never);

    const result = await listFaratamasCalls({ limit: 999 });

    expect(result.items[0]?.providerCallId).toBe('call-1');
    expect(vi.mocked(axios.get)).toHaveBeenCalledWith(
      expect.stringContaining('/calls?skip=0&limit=100'),
      expect.objectContaining({
        headers: { accept: 'application/json', 'X-Api-Key': 'server-only-key' },
      }),
    );
  });

  it('fails closed when the API key is absent', async () => {
    process.env.FARATAMAS_ENABLED = 'true';
    delete process.env.FARATAMAS_API_KEY;

    await expect(listFaratamasCalls()).rejects.toMatchObject({
      status: 503,
      code: 'NOT_CONFIGURED',
    });
    expect(vi.mocked(axios.get)).not.toHaveBeenCalled();
  });
});
