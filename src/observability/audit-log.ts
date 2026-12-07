import { Types } from 'mongoose';
import type { NextRequest } from 'next/server';

import { connectMongoose } from '@/lib/mongoose';
import { getClientIp } from '@/lib/client-ip';
import { AuditLogModel } from '@/models/observability/AuditLog';
import { notifyAdminLogWebhook } from './log-webhook';

export type AuditAction = 'create' | 'update' | 'delete' | 'login' | 'logout' | 'publish' | 'other';

export type AuditSeverity = 'low' | 'medium' | 'high' | 'critical';

export type AuditChange = {
  field: string;
  before?: unknown;
  after?: unknown;
};

export type AuditActor = {
  id?: string;
  name?: string;
  phone?: string;
  roles?: string[];
};

export type AuditLogInput = {
  action: AuditAction;
  entity: string;
  entityId?: string | null;
  entityLabel?: string;
  summary?: string;
  actor?: AuditActor;
  changes?: AuditChange[];
  route?: string;
  method?: string;
  ip?: string;
  userAgent?: string;
  requestId?: string;
  sessionId?: string;
  metadata?: Record<string, unknown>;
  rawPayload?: unknown;
  severity?: AuditSeverity;
  suspicious?: boolean;
};

/** Minimal shape of the user document returned by requirePermission. */
type ActorLike = {
  _id?: unknown;
  id?: unknown;
  fname?: string;
  lname?: string;
  phone?: string;
  roles?: string[];
};

export function actorFromUser(user: ActorLike | null | undefined): AuditActor {
  if (!user) return {};
  const name = [user.fname, user.lname].filter(Boolean).join(' ').trim();
  const rawId = user._id ?? user.id;
  return {
    id: rawId ? String(rawId) : undefined,
    name: name || undefined,
    phone: user.phone,
    roles: user.roles ?? [],
  };
}

export function actorFromRequestHeaders(req: NextRequest): AuditActor {
  return {
    id: req.headers.get('x-user-id') ?? undefined,
    phone: req.headers.get('x-user-phone') ?? undefined,
    roles: req.headers.get('x-user-roles')?.split(',').filter(Boolean) ?? [],
  };
}

/** Extract client IP + user-agent + route from a Next.js request. */
export function requestContext(
  req: NextRequest,
): Pick<AuditLogInput, 'route' | 'method' | 'ip' | 'userAgent' | 'requestId' | 'sessionId'> {
  const ip = getClientIp(req);
  let route: string | undefined;
  try {
    route = new URL(req.url).pathname;
  } catch {
    route = undefined;
  }
  return {
    route,
    method: req.method,
    ip,
    userAgent: req.headers.get('user-agent') ?? undefined,
    requestId: req.headers.get('x-request-id') ?? req.headers.get('x-correlation-id') ?? undefined,
    sessionId: req.headers.get('x-session-id') ?? undefined,
  };
}

const isPlainValue = (v: unknown) =>
  v == null || typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean';

function normalize(value: unknown): unknown {
  if (value instanceof Date) return value.toISOString();
  if (value instanceof Types.ObjectId) return value.toString();
  if (Array.isArray(value)) return value.map(normalize);
  if (isPlainValue(value)) return value;
  try {
    return JSON.parse(JSON.stringify(value));
  } catch {
    return String(value);
  }
}

function deepEqual(a: unknown, b: unknown): boolean {
  return JSON.stringify(normalize(a)) === JSON.stringify(normalize(b));
}

/**
 * Compute a field-level diff between two objects. Pass `fields` to limit which
 * keys are compared (otherwise the union of both objects' keys is used).
 */
export function diffChanges(
  before: Record<string, unknown> | null | undefined,
  after: Record<string, unknown> | null | undefined,
  fields?: string[],
): AuditChange[] {
  const b = before ?? {};
  const a = after ?? {};
  const keys = fields ?? Array.from(new Set([...Object.keys(b), ...Object.keys(a)]));
  const changes: AuditChange[] = [];
  for (const field of keys) {
    if (!deepEqual(b[field], a[field])) {
      changes.push({ field, before: normalize(b[field]), after: normalize(a[field]) });
    }
  }
  return changes;
}

export async function logAudit(input: AuditLogInput): Promise<void> {
  try {
    // Skip pure updates that changed nothing.
    if (input.action === 'update' && input.changes && input.changes.length === 0) {
      return;
    }
    await connectMongoose();
    const actorId =
      input.actor?.id && Types.ObjectId.isValid(input.actor.id)
        ? new Types.ObjectId(input.actor.id)
        : undefined;
    const burstDelete =
      input.action === 'delete' && actorId
        ? await AuditLogModel.countDocuments({
            actorId,
            action: 'delete',
            createdAt: { $gte: new Date(Date.now() - 10 * 60 * 1000) },
          }).exec()
        : 0;
    const suspicious = (input.suspicious ?? inferSuspicious(input)) || burstDelete >= 2;
    const severity = input.severity ?? (burstDelete >= 2 ? 'critical' : inferSeverity(input));

    const created = await AuditLogModel.create({
      action: input.action,
      entity: input.entity,
      entityId: input.entityId ? String(input.entityId) : undefined,
      entityLabel: input.entityLabel,
      summary: input.summary,
      actorId,
      actorName: input.actor?.name,
      actorPhone: input.actor?.phone,
      actorRoles: input.actor?.roles ?? [],
      changes: (input.changes ?? []).map((c) => ({
        field: c.field,
        before: normalize(c.before),
        after: normalize(c.after),
      })),
      route: input.route,
      method: input.method,
      ip: input.ip,
      userAgent: input.userAgent,
      requestId:
        input.requestId ?? (String((input.metadata as any)?.requestId ?? '').trim() || undefined),
      sessionId:
        input.sessionId ?? (String((input.metadata as any)?.sessionId ?? '').trim() || undefined),
      metadata: input.metadata ? (normalize(input.metadata) as Record<string, unknown>) : undefined,
      rawPayload: input.rawPayload == null ? undefined : normalize(input.rawPayload),
      severity,
      suspicious,
    });
    void notifyAdminLogWebhook('audit', created.toObject());
  } catch (writeError) {
    console.error('[audit-log] failed to persist audit log', writeError);
  }
}

/** Fire-and-forget variant — never blocks the request path. */
export function logAuditLater(input: AuditLogInput): void {
  void logAudit(input);
}

function inferSeverity(input: AuditLogInput): AuditSeverity {
  if (input.action === 'delete') return input.entity === 'user' ? 'critical' : 'high';
  if (input.action === 'login' || input.action === 'logout') return 'low';
  if (input.entity === 'order') return 'high';
  if (
    input.changes?.some((change) =>
      ['price', 'priceAmount', 'inventory', 'quantity', 'roles', 'permissions', 'status'].some(
        (key) => change.field.toLowerCase().includes(key.toLowerCase()),
      ),
    )
  ) {
    return 'high';
  }
  if (input.action === 'create' || input.action === 'publish') return 'medium';
  return 'medium';
}

function inferSuspicious(input: AuditLogInput): boolean {
  if (input.action === 'delete') return true;
  if (input.severity === 'critical') return true;
  return Boolean(
    input.changes?.some((change) =>
      ['roles', 'permissions'].some((key) => change.field.toLowerCase().includes(key)),
    ),
  );
}
