import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import { jsonError } from '@/lib/http';
import { logAudit, type AuditAction, type AuditSeverity } from '@/observability/audit-log';

export const runtime = 'nodejs';

const actionSchema = z.enum(['create', 'update', 'delete', 'login', 'logout', 'publish', 'other']);
const severitySchema = z.enum(['low', 'medium', 'high', 'critical']).optional();

const ingestSchema = z.object({
  action: actionSchema,
  entity: z.string().min(1).max(120),
  entityId: z.string().nullish(),
  entityLabel: z.string().optional(),
  summary: z.string().optional(),
  actor: z
    .object({
      id: z.string().optional(),
      name: z.string().optional(),
      phone: z.string().optional(),
      roles: z.array(z.string()).optional(),
    })
    .optional(),
  changes: z
    .array(
      z.object({
        field: z.string(),
        before: z.unknown().optional(),
        after: z.unknown().optional(),
      }),
    )
    .optional(),
  route: z.string().optional(),
  method: z.string().optional(),
  ip: z.string().optional(),
  userAgent: z.string().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
  severity: severitySchema,
  suspicious: z.boolean().optional(),
});

export async function POST(req: NextRequest): Promise<NextResponse> {
  if (req.headers.get('x-audit-ingest-secret') !== process.env.JWT_SECRET) {
    return jsonError(401, 'Unauthorized');
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError(400, 'Invalid JSON body');
  }

  const parsed = ingestSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(400, 'Invalid audit payload');
  }

  await logAudit({
    ...parsed.data,
    action: parsed.data.action as AuditAction,
    severity: parsed.data.severity as AuditSeverity | undefined,
  });

  return NextResponse.json({ ok: true });
}
