import { createHash } from 'crypto';
import { Types } from 'mongoose';
import { CustomerVisitEventModel } from '@/models/observability/CustomerVisitEvent';

export type CustomerVisitPayload = {
  sessionId: string;
  visitorId: string;
  eventType: 'pageview' | 'heartbeat';
  path: string;
  title?: string;
  referrer?: string;
  landingPath?: string;
  source?: string;
  medium?: string;
  campaign?: string;
  durationMs?: number;
  pageSequence?: number;
  device?: 'mobile' | 'tablet' | 'desktop' | 'unknown';
  viewport?: { width?: number; height?: number };
};

function clip(value: unknown, max: number): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, max) : undefined;
}

function positiveNumber(value: unknown, max: number): number | undefined {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) return undefined;
  return Math.min(max, Math.floor(parsed));
}

function hashIp(value: string | undefined): string | undefined {
  const clipped = clip(value, 80);
  if (!clipped) return undefined;
  return createHash('sha256').update(clipped).digest('hex');
}

export function sanitizeCustomerVisitPayload(raw: unknown): CustomerVisitPayload | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const body = raw as Record<string, unknown>;
  const sessionId = clip(body.sessionId, 120);
  const visitorId = clip(body.visitorId, 120);
  const eventType = body.eventType === 'heartbeat' ? 'heartbeat' : 'pageview';
  const path = clip(body.path, 300);
  if (!sessionId || !visitorId || !path || !path.startsWith('/')) return null;

  const viewport =
    body.viewport && typeof body.viewport === 'object' && !Array.isArray(body.viewport)
      ? (body.viewport as Record<string, unknown>)
      : {};

  return {
    sessionId,
    visitorId,
    eventType,
    path,
    title: clip(body.title, 200),
    referrer: clip(body.referrer, 500),
    landingPath: clip(body.landingPath, 300),
    source: clip(body.source, 120),
    medium: clip(body.medium, 120),
    campaign: clip(body.campaign, 160),
    durationMs: positiveNumber(body.durationMs, 24 * 60 * 60 * 1000),
    pageSequence: positiveNumber(body.pageSequence, 10_000),
    device:
      body.device === 'mobile' || body.device === 'tablet' || body.device === 'desktop'
        ? body.device
        : 'unknown',
    viewport: {
      width: positiveNumber(viewport.width, 10000),
      height: positiveNumber(viewport.height, 10000),
    },
  };
}

export async function recordCustomerVisit(input: {
  payload: CustomerVisitPayload;
  userId?: string;
  ip?: string;
  userAgent?: string;
}) {
  const userObjectId =
    input.userId && Types.ObjectId.isValid(input.userId) ? new Types.ObjectId(input.userId) : null;
  await CustomerVisitEventModel.create({
    ...input.payload,
    userId: userObjectId ?? undefined,
    ipHash: hashIp(input.ip),
    userAgent: clip(input.userAgent, 300),
  });
}
