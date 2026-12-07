import axios from 'axios';

import { parseFaratamasCallList } from './contracts';

const DEFAULT_BASE_URL = 'https://api.faratamas.com/developer/v1';
const DEFAULT_TIMEOUT_MS = 10_000;

export class FaratamasApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
  ) {
    super(message);
    this.name = 'FaratamasApiError';
  }
}

export type FaratamasCallFilters = {
  from?: string;
  to?: string;
  party?: string;
  source?: string;
  destination?: string;
  type?: number;
  status?: number;
  skip?: number;
  limit?: number;
};

function enabled() {
  return process.env.FARATAMAS_ENABLED !== 'false';
}

function baseUrl() {
  return (process.env.FARATAMAS_API_BASE_URL?.trim() || DEFAULT_BASE_URL).replace(/\/$/, '');
}

function timeoutMs() {
  const value = Number(process.env.FARATAMAS_REQUEST_TIMEOUT_MS ?? DEFAULT_TIMEOUT_MS);
  return Number.isFinite(value) ? Math.min(Math.max(value, 2_000), 30_000) : DEFAULT_TIMEOUT_MS;
}

function validateBaseUrl(url: string) {
  const parsed = new URL(url);
  const localOverride = process.env.FARATAMAS_ALLOW_INSECURE_LOCAL === 'true';
  if (parsed.protocol !== 'https:' && !(localOverride && process.env.NODE_ENV !== 'production')) {
    throw new FaratamasApiError('Faratamas API URL must use HTTPS', 500, 'INSECURE_BASE_URL');
  }
  return parsed;
}

export function getFaratamasConfigStatus() {
  return {
    enabled: enabled(),
    apiConfigured: enabled() && Boolean(process.env.FARATAMAS_API_KEY?.trim()),
    webhookConfigured: enabled() && Boolean(process.env.FARATAMAS_WEBHOOK_SECRET?.trim()),
    baseUrl: baseUrl(),
  };
}

function requireApiKey() {
  if (!enabled() || !process.env.FARATAMAS_API_KEY?.trim()) {
    throw new FaratamasApiError('Faratamas API is not configured', 503, 'NOT_CONFIGURED');
  }
  return process.env.FARATAMAS_API_KEY.trim();
}

async function request(path: string): Promise<{ status: number; body: unknown }> {
  const apiKey = requireApiKey();
  const target = validateBaseUrl(`${baseUrl()}${path.startsWith('/') ? path : `/${path}`}`);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs());
  try {
    const response = await axios.get(target.toString(), {
      headers: {
        accept: 'application/json',
        'X-Api-Key': apiKey,
      },
      signal: controller.signal,
      timeout: timeoutMs(),
      responseType: 'json',
      validateStatus: () => true,
    });
    const body: unknown = response.data;
    if (response.status < 200 || response.status >= 300) {
      throw new FaratamasApiError(
        `Faratamas request failed with HTTP ${response.status}`,
        response.status,
        `HTTP_${response.status}`,
      );
    }
    return { status: response.status, body };
  } catch (error) {
    if (error instanceof FaratamasApiError) throw error;
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new FaratamasApiError('Faratamas request timed out', 504, 'TIMEOUT');
    }
    throw new FaratamasApiError('Faratamas request failed', 502, 'NETWORK_ERROR');
  } finally {
    clearTimeout(timer);
  }
}

function query(filters: FaratamasCallFilters) {
  const params = new URLSearchParams();
  for (const key of ['from', 'to', 'party', 'source', 'destination'] as const) {
    const value = filters[key]?.trim();
    if (value) params.set(key, value);
  }
  if (filters.type !== undefined) params.set('type', String(filters.type));
  if (filters.status !== undefined) params.set('status', String(filters.status));
  const skip = Number.isInteger(filters.skip) && (filters.skip ?? 0) >= 0 ? filters.skip : 0;
  const limit = Number.isInteger(filters.limit)
    ? Math.min(Math.max(filters.limit ?? 50, 1), 100)
    : 50;
  params.set('skip', String(skip));
  params.set('limit', String(limit));
  return params;
}

export async function listFaratamasCalls(filters: FaratamasCallFilters = {}) {
  const { body } = await request(`/calls?${query(filters).toString()}`);
  return parseFaratamasCallList(body);
}

export async function getFaratamasLiveCalls() {
  const { body } = await request('/live-calls');
  return body;
}

export async function getFaratamasExtensions() {
  const { body } = await request('/extensions');
  return body;
}

export async function getFaratamasExtensionStats() {
  const { body } = await request('/extensions/stats');
  return body;
}

export async function getFaratamasRecording(linkedId: string) {
  if (!/^[a-zA-Z0-9._:-]{1,160}$/.test(linkedId)) {
    throw new FaratamasApiError('Invalid Faratamas linkedId', 400, 'INVALID_LINKED_ID');
  }
  const apiKey = requireApiKey();
  const target = validateBaseUrl(`${baseUrl()}/calls/${encodeURIComponent(linkedId)}/recording`);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs());
  try {
    const response = await axios.get<ArrayBuffer>(target.toString(), {
      headers: { accept: 'audio/*', 'X-Api-Key': apiKey },
      signal: controller.signal,
      timeout: timeoutMs(),
      responseType: 'arraybuffer',
      validateStatus: () => true,
    });
    if (response.status === 204) return { status: 204, contentType: null, body: null };
    if (response.status < 200 || response.status >= 300) {
      throw new FaratamasApiError(
        `Faratamas recording request failed with HTTP ${response.status}`,
        response.status,
        `HTTP_${response.status}`,
      );
    }
    return {
      status: response.status,
      contentType: String(response.headers['content-type'] || 'audio/mpeg'),
      body: response.data,
    };
  } catch (error) {
    if (error instanceof FaratamasApiError) throw error;
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new FaratamasApiError('Faratamas recording request timed out', 504, 'TIMEOUT');
    }
    throw new FaratamasApiError('Faratamas recording request failed', 502, 'NETWORK_ERROR');
  } finally {
    clearTimeout(timer);
  }
}
