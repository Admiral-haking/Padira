import { randomUUID } from 'node:crypto';

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import { HttpError, requirePermission } from '@/lib/auth';
import {
  VoiceGatewayClientError,
  cancelVoiceCall,
  createVoiceCall,
  getVoiceCall,
  getVoiceGatewayReadiness,
  getVoiceRecording,
  getVoiceGatewayConfig,
  listLiveVoiceCalls,
  listVoiceAgents,
  listVoiceCalls,
  reconcileVoiceCall,
  requestVoiceGateway,
  updateVoiceGatewayConfig,
  voiceCallAction,
} from '@/services/voice-gateway/client';
import {
  normalizeIranPhoneNumber,
  voiceGatewayConfigStatus,
} from '@/services/voice-gateway/contracts';

export const runtime = 'nodejs';

const callSchema = z.object({
  provider: z.enum(['faratamas', 'asterisk']).optional(),
  agentId: z.string().trim().min(1).max(160).optional(),
  customerNumber: z.string().trim().min(1).max(32),
  operationId: z
    .string()
    .trim()
    .min(1)
    .max(160)
    .default(() => randomUUID()),
  record: z.literal(true),
  from: z.string().trim().max(128).optional(),
  voiceMessageId: z.string().trim().max(160).optional(),
  retries: z.number().int().min(0).max(3).optional(),
});

const actionSchema = z.object({
  action: z.enum(['hold', 'resume', 'mute', 'unmute', 'transfer', 'dtmf', 'cancel']),
  payload: z.record(z.string(), z.unknown()).optional(),
});

const voiceConfigSchema = z
  .object({
    asterisk: z
      .object({
        baseUrl: z.string().trim().max(512).optional(),
        username: z.string().trim().max(160).optional(),
        password: z.string().trim().min(8).max(32_000).optional(),
        application: z.string().trim().max(160).optional(),
        allowInsecureLocal: z.boolean().optional(),
        timeoutMs: z.number().int().min(1_000).max(30_000).optional(),
      })
      .strict()
      .optional(),
    nexfon: z
      .object({
        enabled: z.boolean().optional(),
        sipDomain: z.string().trim().max(253).optional(),
        transport: z.enum(['udp', 'tcp', 'tls', 'ws', 'wss']).optional(),
        port: z.number().int().min(1).max(65_535).optional(),
        username: z.string().trim().max(160).optional(),
        password: z.string().trim().min(8).max(32_000).optional(),
        callerId: z.string().trim().max(64).optional(),
        outboundPrefix: z.string().trim().max(16).optional(),
        extension: z.string().trim().max(64).optional(),
        endpointName: z.string().trim().max(64).optional(),
        directOutbound: z.boolean().optional(),
        codecs: z.string().trim().max(128).optional(),
        dtmfMode: z.enum(['rfc4733', 'inband', 'info']).optional(),
        displayName: z.string().trim().max(160).optional(),
        registrationExpirySeconds: z.number().int().min(60).max(86_400).optional(),
      })
      .strict()
      .optional(),
    faratamas: z
      .object({
        enabled: z.boolean().optional(),
        baseUrl: z.string().trim().max(512).optional(),
        apiKey: z.string().trim().min(8).max(32_000).optional(),
        webhookSecret: z.string().trim().min(8).max(32_000).optional(),
        from: z.string().trim().max(64).optional(),
        timeoutMs: z.number().int().min(1_000).max(30_000).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

function response(value: unknown, status = 200, headers?: HeadersInit) {
  return NextResponse.json(value, {
    status,
    headers: { 'Cache-Control': 'no-store', ...(headers ?? {}) },
  });
}

function errorResponse(error: unknown) {
  if (error instanceof HttpError)
    return response(
      { ok: false, code: 'AUTHORIZATION_FAILED', error: error.message },
      error.status,
    );
  if (error instanceof VoiceGatewayClientError) {
    const retryAfter =
      error.retryAfterSeconds === undefined ? undefined : String(error.retryAfterSeconds);
    return response(
      {
        ok: false,
        code: error.code,
        error: error.message,
        ...(error.retryable ? { retryable: true } : {}),
        ...(error.retryAfterSeconds !== undefined
          ? { retryAfterSeconds: error.retryAfterSeconds }
          : {}),
      },
      error.status,
      retryAfter ? { 'Retry-After': retryAfter } : undefined,
    );
  }
  return response({ ok: false, code: 'VOICE_INTERNAL_ERROR', error: 'خطای داخلی مرکز تماس.' }, 500);
}

async function body(req: NextRequest): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    return null;
  }
}

async function updateVoiceConfig(req: NextRequest) {
  await requirePermission(req, 'voice:manage');
  const parsed = voiceConfigSchema.safeParse(await body(req));
  if (!parsed.success)
    return response(
      {
        ok: false,
        code: 'INVALID_REQUEST',
        error: 'تنظیمات مرکز تماس معتبر نیست.',
        issues: parsed.error.issues,
      },
      400,
    );
  return response(
    await updateVoiceGatewayConfig(
      parsed.data,
      req.headers.get('idempotency-key')?.trim() || randomUUID(),
    ),
  );
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const segments = (await params).path ?? [];
  try {
    if (segments[0] === 'status' && segments.length === 1) {
      await requirePermission(req, 'voice:read');
      const config = voiceGatewayConfigStatus();
      if (!config.configured) return response({ ok: true, config, readiness: null });
      try {
        return response({ ok: true, config, readiness: await getVoiceGatewayReadiness() });
      } catch (error) {
        return errorResponse(error);
      }
    }
    if (segments[0] === 'config' && segments.length === 1) {
      await requirePermission(req, 'voice:read');
      return response(await getVoiceGatewayConfig());
    }
    await requirePermission(
      req,
      segments[0] === 'calls' && segments[2] === 'recording' ? 'voice:recordings' : 'voice:read',
    );
    if (segments[0] === 'agents' && segments.length === 1) return response(await listVoiceAgents());
    if (segments[0] === 'calls' && segments.length === 1) {
      const rawLimit = Number(req.nextUrl.searchParams.get('limit') ?? '50');
      return response(await listVoiceCalls(Number.isFinite(rawLimit) ? rawLimit : 50));
    }
    if (segments[0] === 'calls' && segments[1] === 'live' && segments.length === 2)
      return response(await listLiveVoiceCalls());
    if (segments[0] === 'calls' && segments.length === 2)
      return response(await getVoiceCall(segments[1]));
    if (segments[0] === 'calls' && segments[2] === 'recording' && segments.length === 3) {
      const recording = await getVoiceRecording(segments[1]);
      if ('data' in recording) {
        return new NextResponse(new Uint8Array(Buffer.from(recording.data, 'base64')), {
          status: recording.status,
          headers: {
            'Content-Type': recording.contentType,
            'Cache-Control': 'no-store',
            'Content-Disposition': 'inline',
          },
        });
      }
      return response(recording);
    }
    if (['queues', 'routes', 'webrtc'].includes(segments[0]))
      return response(
        {
          ok: false,
          code: 'PROVIDER_UNSUPPORTED',
          error: 'این قابلیت هنوز توسط provider آماده نیست.',
        },
        501,
      );
    return response({ ok: false, code: 'NOT_FOUND', error: 'مسیر مرکز تماس پیدا نشد.' }, 404);
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const segments = (await params).path ?? [];
  try {
    if (segments[0] === 'config' && segments.length === 1) return updateVoiceConfig(req);
    if (segments[0] === 'calls' && segments.length === 1) {
      await requirePermission(req, 'voice:call');
      const parsed = callSchema.safeParse(await body(req));
      if (!parsed.success)
        return response(
          {
            ok: false,
            code: 'INVALID_REQUEST',
            error: 'اطلاعات تماس معتبر نیست.',
            issues: parsed.error.issues,
          },
          400,
        );
      const customerNumber = normalizeIranPhoneNumber(parsed.data.customerNumber);
      if (!customerNumber)
        return response(
          { ok: false, code: 'INVALID_PHONE', error: 'شمارهٔ موبایل معتبر نیست.' },
          400,
        );
      const result = await createVoiceCall(
        { ...parsed.data, customerNumber },
        req.headers.get('idempotency-key')?.trim() || randomUUID(),
      );
      return response(result, 202);
    }
    if (segments[0] === 'calls' && segments[2] === 'cancel' && segments.length === 3) {
      await requirePermission(req, 'voice:call');
      return response(await cancelVoiceCall(segments[1]));
    }
    if (segments[0] === 'calls' && segments[2] === 'reconcile' && segments.length === 3) {
      await requirePermission(req, 'voice:call');
      return response(await reconcileVoiceCall(segments[1]));
    }
    if (segments[0] === 'calls' && segments[2] === 'actions' && segments.length === 3) {
      await requirePermission(req, 'voice:call');
      const parsed = actionSchema.safeParse(await body(req));
      if (!parsed.success)
        return response(
          {
            ok: false,
            code: 'INVALID_REQUEST',
            error: 'عملیات تماس معتبر نیست.',
            issues: parsed.error.issues,
          },
          400,
        );
      return response(await voiceCallAction(segments[1], parsed.data.action, parsed.data.payload));
    }
    if (segments[0] === 'agents' && segments.length === 1) {
      await requirePermission(req, 'voice:manage');
      const parsed = z
        .object({
          label: z.string().trim().min(1).max(120),
          destination: z.string().trim().min(2).max(128),
        })
        .safeParse(await body(req));
      if (!parsed.success)
        return response(
          {
            ok: false,
            code: 'INVALID_REQUEST',
            error: 'اطلاعات داخلی معتبر نیست.',
            issues: parsed.error.issues,
          },
          400,
        );
      return response(
        await requestVoiceGateway('/v1/agents', {
          method: 'POST',
          body: parsed.data,
          idempotencyKey: req.headers.get('idempotency-key')?.trim() || randomUUID(),
        }),
        201,
      );
    }
    if (segments[0] === 'agents' && segments[2] === 'disable' && segments.length === 3) {
      await requirePermission(req, 'voice:manage');
      return response(
        await requestVoiceGateway(`/v1/agents/${encodeURIComponent(segments[1])}/disable`, {
          method: 'POST',
          body: {},
        }),
      );
    }
    if (['queues', 'routes', 'webrtc'].includes(segments[0])) {
      await requirePermission(req, segments[0] === 'webrtc' ? 'voice:call' : 'voice:routing');
      return response(
        {
          ok: false,
          code: 'PROVIDER_UNSUPPORTED',
          error: 'این قابلیت تا آماده‌شدن provider در دسترس نیست.',
        },
        501,
      );
    }
    return response({ ok: false, code: 'NOT_FOUND', error: 'مسیر مرکز تماس پیدا نشد.' }, 404);
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const segments = (await params).path ?? [];
  try {
    if (segments[0] === 'config' && segments.length === 1) return updateVoiceConfig(req);
    if (segments[0] !== 'agents' || segments.length !== 2)
      return response({ ok: false, code: 'NOT_FOUND', error: 'مسیر مرکز تماس پیدا نشد.' }, 404);
    await requirePermission(req, 'voice:manage');
    const parsed = z
      .object({
        label: z.string().trim().min(1).max(120).optional(),
        destination: z.string().trim().min(2).max(128).optional(),
        enabled: z.boolean().optional(),
      })
      .refine((value) => Object.keys(value).length > 0)
      .safeParse(await body(req));
    if (!parsed.success)
      return response(
        {
          ok: false,
          code: 'INVALID_REQUEST',
          error: 'اطلاعات داخلی معتبر نیست.',
          issues: parsed.error.issues,
        },
        400,
      );
    return response(
      await requestVoiceGateway(`/v1/agents/${encodeURIComponent(segments[1])}`, {
        method: 'PATCH',
        body: parsed.data,
      }),
    );
  } catch (error) {
    return errorResponse(error);
  }
}
