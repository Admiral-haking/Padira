import { afterEach, describe, expect, it, vi } from 'vitest';

import { describeImageWithOllama } from '@/services/ai/ollamaVision';
import { axiosRequest } from '@/utils/axios-request';

vi.mock('@/utils/axios-request', () => ({
  axiosRequest: vi.fn(),
}));

describe('Ollama vision image description', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    delete process.env.OLLAMA_BASE_URL;
    delete process.env.OLLAMA_VISION_MODEL;
  });

  it('calls local Ollama generate API with moondream by default', async () => {
    vi.mocked(axiosRequest).mockResolvedValue({
      ok: true,
      json: async () => ({ response: 'A red product box on a table.' }),
    } as Response);

    const result = await describeImageWithOllama({
      imageBase64: 'data:image/jpeg;base64,abc123',
      mediaType: 'image/jpeg',
      timeoutMs: 1000,
    });

    expect(result.description).toBe('A red product box on a table.');
    expect(result.model).toBe('moondream');
    expect(axiosRequest).toHaveBeenCalledWith(
      'http://127.0.0.1:11434/api/generate',
      expect.objectContaining({
        method: 'POST',
        body: expect.stringContaining('"images":["abc123"]'),
      }),
    );
  });

  it('surfaces Ollama failures', async () => {
    vi.mocked(axiosRequest).mockResolvedValue({
      ok: false,
      statusText: 'Not Found',
      text: async () => 'model not found',
    } as Response);

    await expect(
      describeImageWithOllama({
        imageBase64: 'abc123',
        mediaType: 'image/png',
        timeoutMs: 1000,
      }),
    ).rejects.toThrow('model not found');
  });
});
