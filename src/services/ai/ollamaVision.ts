import { axiosRequest } from '@/utils/axios-request';

export type OllamaVisionMediaType = 'image/png' | 'image/jpeg' | 'image/webp';

export interface DescribeImageWithOllamaInput {
  imageBase64: string;
  mediaType: OllamaVisionMediaType;
  prompt?: string;
  model?: string;
  timeoutMs?: number;
}

export interface OllamaImageDescription {
  model: string;
  description: string;
  elapsedMs: number;
}

const DEFAULT_MODEL = 'moondream';
const DEFAULT_BASE_URL = 'http://127.0.0.1:11434';
const DEFAULT_TIMEOUT_MS = 90_000;
const DEFAULT_PROMPT =
  'Describe this ecommerce product image accurately. Mention visible product type, color, packaging, text, defects, and any uncertainty.';

function stripDataUrlPrefix(value: string) {
  return value.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, '').trim();
}

function normalizeBaseUrl(value?: string) {
  return (value?.trim() || DEFAULT_BASE_URL).replace(/\/+$/, '');
}

function normalizeModel(value?: string) {
  return value?.trim() || process.env.OLLAMA_VISION_MODEL?.trim() || DEFAULT_MODEL;
}

export async function describeImageWithOllama(
  input: DescribeImageWithOllamaInput,
): Promise<OllamaImageDescription> {
  const startedAt = Date.now();
  const model = normalizeModel(input.model);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), input.timeoutMs ?? DEFAULT_TIMEOUT_MS);

  try {
    const response = await axiosRequest(
      `${normalizeBaseUrl(process.env.OLLAMA_BASE_URL)}/api/generate`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          model,
          prompt: input.prompt?.trim() || DEFAULT_PROMPT,
          images: [stripDataUrlPrefix(input.imageBase64)],
          stream: false,
        }),
      },
    );

    if (!response.ok) {
      const message = (await response.text().catch(() => '')) || response.statusText;
      throw new Error(`Ollama image description failed: ${message}`);
    }

    const payload = (await response.json()) as { response?: unknown; error?: unknown };
    if (typeof payload.error === 'string' && payload.error.trim()) {
      throw new Error(payload.error.trim());
    }

    const description = typeof payload.response === 'string' ? payload.response.trim() : '';
    if (!description) {
      throw new Error('Ollama returned an empty image description.');
    }

    return {
      model,
      description,
      elapsedMs: Date.now() - startedAt,
    };
  } finally {
    clearTimeout(timeout);
  }
}
