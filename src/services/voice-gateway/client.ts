import { createHmac, randomUUID } from 'node:crypto';

import { axiosRequest, safeJson } from '@/utils/axios-request';

import type {
  VoiceAgent,
  VoiceCall,
  VoiceListResponse,
  VoiceProvider,
  VoiceReadiness,
} from './contracts';

const DEFAULT_TIMEOUT_MS = 15_000;

export class VoiceGatewayClientError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
    readonly retryable = false,
    readonly retryAfterSeconds?: number,
  ) {
    super(message);
    this.name = 'VoiceGatewayClientError';
  }
}

export interface VoiceGatewayConfigPatch {
  asterisk?: {
    baseUrl?: string;
    username?: string;
    password?: string;
    application?: string;
    allowInsecureLocal?: boolean;
    timeoutMs?: number;
  };
  nexfon?: {
    enabled?: boolean;
    sipDomain?: string;
    transport?: 'udp' | 'tcp' | 'tls' | 'ws' | 'wss';
    port?: number;
    username?: string;
    password?: string;
    callerId?: string;
    outboundPrefix?: string;
    extension?: string;
    endpointName?: string;
    directOutbound?: boolean;
    codecs?: string;
    dtmfMode?: 'rfc4733' | 'inband' | 'info';
    displayName?: string;
    registrationExpirySeconds?: number;
  };
  faratamas?: {
    enabled?: boolean;
    baseUrl?: string;
    apiKey?: string;
    webhookSecret?: string;
    from?: string;
    timeoutMs?: number;
  };
}

function gatewayConfig() {
  const enabled = process.env.VOICE_GATEWAY_ENABLED !== 'false';
  const baseUrl = process.env.VOICE_GATEWAY_URL?.trim();
  const secret = process.env.VOICE_GATEWAY_SHARED_SECRET?.trim();
  const siteKey = process.env.VOICE_GATEWAY_SITE_KEY?.trim() || 'padira';
  if (!enabled)
    throw new VoiceGatewayClientError(
      'سرویس تماس برای این سایت غیرفعال است.',
      503,
      'VOICE_DISABLED',
    );
  if (!baseUrl || !secret) {
    throw new VoiceGatewayClientError(
      'Voice Gateway روی سرور تنظیم نشده است.',
      503,
      'VOICE_GATEWAY_NOT_CONFIGURED',
    );
  }
  const parsed = new URL(baseUrl);
  const allowInsecureLocal = process.env.VOICE_GATEWAY_ALLOW_INSECURE_LOCAL === 'true';
  const isLoopbackGateway = ['127.0.0.1', 'localhost'].includes(parsed.hostname);
  if (parsed.protocol !== 'https:' && !(allowInsecureLocal && isLoopbackGateway)) {
    throw new VoiceGatewayClientError(
      'آدرس Voice Gateway امن نیست.',
      500,
      'VOICE_GATEWAY_INSECURE_URL',
    );
  }
  return { baseUrl: baseUrl.replace(/\/$/, ''), secret, siteKey };
}

function errorBody(value: unknown): {
  error?: string;
  code?: string;
  retryable?: boolean;
  retryAfterSeconds?: number;
} {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const body = value as Record<string, unknown>;
  return {
    ...(typeof body.error === 'string' ? { error: body.error } : {}),
    ...(typeof body.code === 'string' ? { code: body.code } : {}),
    ...(body.retryable === true ? { retryable: true } : {}),
    ...(typeof body.retryAfterSeconds === 'number'
      ? { retryAfterSeconds: body.retryAfterSeconds }
      : {}),
  };
}

export async function requestVoiceGateway<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
    body?: unknown;
    idempotencyKey?: string;
    timeoutMs?: number;
    admin?: boolean;
  } = {},
): Promise<T> {
  const config = gatewayConfig();
  const rawBody = options.body === undefined ? '' : JSON.stringify(options.body);
  const timestamp = String(Math.floor(Date.now() / 1000));
  const signature = `sha256=${createHmac('sha256', config.secret).update(`${timestamp}.${rawBody}`).digest('hex')}`;
  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(),
    Math.min(Math.max(options.timeoutMs ?? DEFAULT_TIMEOUT_MS, 1_000), 30_000),
  );
  try {
    const response = await axiosRequest(
      `${config.baseUrl}${path.startsWith('/') ? path : `/${path}`}`,
      {
        method: options.method ?? 'GET',
        headers: {
          accept: 'application/json',
          ...(rawBody ? { 'content-type': 'application/json' } : {}),
          'x-voice-site': config.siteKey,
          'x-voice-timestamp': timestamp,
          'x-voice-signature': signature,
          ...(options.admin ? { 'x-voice-admin': 'config' } : {}),
          ...(options.method && options.method !== 'GET'
            ? { 'idempotency-key': options.idempotencyKey || randomUUID() }
            : {}),
        },
        ...(rawBody ? { body: rawBody } : {}),
        signal: controller.signal,
        cache: 'no-store',
        timeoutMs: Math.min(Math.max(options.timeoutMs ?? DEFAULT_TIMEOUT_MS, 1_000), 30_000),
      },
    );
    const payload = await safeJson(response);
    if (!response.ok) {
      const details = errorBody(payload);
      throw new VoiceGatewayClientError(
        details.error || `Voice Gateway request failed with HTTP ${response.status}`,
        response.status,
        details.code || `HTTP_${response.status}`,
        details.retryable === true || response.status === 429 || response.status >= 500,
        details.retryAfterSeconds,
      );
    }
    return payload as T;
  } catch (error) {
    if (error instanceof VoiceGatewayClientError) throw error;
    if (
      (error instanceof DOMException && error.name === 'AbortError') ||
      (error as { code?: string; name?: string })?.code === 'ERR_CANCELED' ||
      (error as { code?: string; name?: string })?.name === 'CanceledError'
    ) {
      throw new VoiceGatewayClientError(
        'پاسخ مرکز تماس به‌موقع دریافت نشد.',
        504,
        'VOICE_GATEWAY_TIMEOUT',
        true,
      );
    }
    throw new VoiceGatewayClientError(
      'ارتباط با مرکز تماس برقرار نشد.',
      502,
      'VOICE_GATEWAY_NETWORK',
      true,
    );
  } finally {
    clearTimeout(timeout);
  }
}

export async function getVoiceGatewayConfig() {
  return requestVoiceGateway<{
    ok: true;
    config: Record<string, unknown>;
    configuredSecrets: string[];
    updatedAt: string | null;
  }>('/v1/admin/config', { admin: true });
}

export async function updateVoiceGatewayConfig(
  patch: VoiceGatewayConfigPatch,
  idempotencyKey: string = randomUUID(),
) {
  return requestVoiceGateway<{
    ok: true;
    config: Record<string, unknown>;
    configuredSecrets: string[];
    updatedAt: string;
    applied: boolean;
    note?: string;
  }>('/v1/admin/config', {
    method: 'PATCH',
    body: patch,
    admin: true,
    idempotencyKey,
  });
}

export async function requestVoiceGatewayBinary(path: string) {
  const config = gatewayConfig();
  const timestamp = String(Math.floor(Date.now() / 1000));
  const signature = `sha256=${createHmac('sha256', config.secret).update(`${timestamp}.`).digest('hex')}`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS);
  try {
    const response = await axiosRequest(
      `${config.baseUrl}${path.startsWith('/') ? path : `/${path}`}`,
      {
        method: 'GET',
        headers: {
          accept: 'application/octet-stream, audio/*, application/json',
          'x-voice-site': config.siteKey,
          'x-voice-timestamp': timestamp,
          'x-voice-signature': signature,
        },
        signal: controller.signal,
        cache: 'no-store',
        timeoutMs: DEFAULT_TIMEOUT_MS,
      },
    );
    if (!response.ok) {
      const details = errorBody(await safeJson(response));
      throw new VoiceGatewayClientError(
        details.error || `Voice Gateway request failed with HTTP ${response.status}`,
        response.status,
        details.code || `HTTP_${response.status}`,
        details.retryable === true || response.status === 429 || response.status >= 500,
        details.retryAfterSeconds,
      );
    }
    return {
      status: response.status,
      contentType: response.headers.get('content-type') || 'application/octet-stream',
      bytes: await response.arrayBuffer(),
    };
  } catch (error) {
    if (error instanceof VoiceGatewayClientError) throw error;
    if (
      (error instanceof DOMException && error.name === 'AbortError') ||
      (error as { code?: string; name?: string })?.code === 'ERR_CANCELED' ||
      (error as { code?: string; name?: string })?.name === 'CanceledError'
    ) {
      throw new VoiceGatewayClientError(
        'پاسخ مرکز تماس به‌موقع دریافت نشد.',
        504,
        'VOICE_GATEWAY_TIMEOUT',
        true,
      );
    }
    throw new VoiceGatewayClientError(
      'ارتباط با مرکز تماس برقرار نشد.',
      502,
      'VOICE_GATEWAY_NETWORK',
      true,
    );
  } finally {
    clearTimeout(timeout);
  }
}

export async function getVoiceGatewayReadiness() {
  return requestVoiceGateway<VoiceReadiness>('/v1/readiness');
}

export async function listVoiceAgents() {
  return requestVoiceGateway<VoiceListResponse<VoiceAgent>>('/v1/agents');
}

export async function listVoiceCalls(limit = 50) {
  return requestVoiceGateway<VoiceListResponse<VoiceCall>>(
    `/v1/calls?limit=${Math.min(Math.max(limit, 1), 100)}`,
  );
}

export async function getVoiceCall(callId: string) {
  return requestVoiceGateway<VoiceCall>(`/v1/calls/${encodeURIComponent(callId)}`);
}

export async function listLiveVoiceCalls() {
  return requestVoiceGateway<VoiceListResponse<VoiceCall>>('/v1/calls/live');
}

export async function createVoiceCall(
  input: {
    provider?: VoiceProvider;
    agentId?: string;
    customerNumber: string;
    operationId: string;
    record: true;
    from?: string;
    voiceMessageId?: string;
    retries?: number;
  },
  idempotencyKey: string,
) {
  return requestVoiceGateway<VoiceCall>('/v1/calls', {
    method: 'POST',
    body: input,
    idempotencyKey,
  });
}

export async function voiceCallAction(
  callId: string,
  action: string,
  payload?: Record<string, unknown>,
) {
  return requestVoiceGateway<VoiceCall>(`/v1/calls/${encodeURIComponent(callId)}/actions`, {
    method: 'POST',
    body: { action, ...(payload ? { payload } : {}) },
  });
}

export async function cancelVoiceCall(callId: string) {
  return requestVoiceGateway<VoiceCall>(`/v1/calls/${encodeURIComponent(callId)}/cancel`, {
    method: 'POST',
    body: {},
  });
}

export async function reconcileVoiceCall(callId: string) {
  return requestVoiceGateway<VoiceCall>(`/v1/calls/${encodeURIComponent(callId)}/reconcile`, {
    method: 'POST',
    body: {},
  });
}

export async function getVoiceRecording(callId: string) {
  const result = await requestVoiceGatewayBinary(
    `/v1/calls/${encodeURIComponent(callId)}/recording`,
  );
  if (result.contentType.includes('application/json')) {
    const payload = JSON.parse(new TextDecoder().decode(result.bytes)) as unknown;
    return payload as { url: string; expiresAt: string };
  }
  return {
    data: Buffer.from(result.bytes).toString('base64'),
    contentType: result.contentType,
    status: result.status,
  };
}
