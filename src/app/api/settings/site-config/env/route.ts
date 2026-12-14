import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { connectMongoose } from '@/lib/mongoose';
import { requirePermission } from '@/lib/auth';
import { getSiteConfig, updateSiteConfig } from '@/services/settings/settingsService';
import { sealEnvSecret } from '@/services/settings/env-secret-vault';
import { ENV_REQUIREMENTS } from '@/settings/site-config/env-presets';
import { padiraDisabledSystemForEnvGroup } from '@/config/padira';
import { actorFromUser, logAuditLater, requestContext } from '@/observability/audit-log';

const schema = z.object({
  key: z.string().regex(/^[A-Z][A-Z0-9_]*$/),
  value: z.string().trim().min(1).max(32_000),
});

function validateEditableValue(
  requirement: (typeof ENV_REQUIREMENTS)[number],
  value: string,
): string | null {
  if (requirement.format === 'url') {
    try {
      const url = new URL(value);
      if (!['http:', 'https:'].includes(url.protocol)) return 'URL باید با http یا https باشد.';
    } catch {
      return 'URL معتبر نیست.';
    }
  }
  if (requirement.format === 'boolean' && !['true', 'false'].includes(value.toLowerCase())) {
    return 'فقط true یا false معتبر است.';
  }
  if (requirement.format === 'number' && !Number.isFinite(Number(value))) {
    return 'مقدار باید عددی باشد.';
  }
  if (requirement.format === 'path' && (!value.startsWith('/') || value.startsWith('//'))) {
    return 'مسیر باید با / شروع شود.';
  }
  return null;
}

export async function PATCH(request: NextRequest) {
  const actor = await requirePermission(request, 'integrations:admin');
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ ok: false, code: 'INVALID_SECRET_INPUT' }, { status: 400 });
  }

  const requirement = ENV_REQUIREMENTS.find((item) => item.key === parsed.data.key);
  if (!requirement || (!requirement.secret && !requirement.siteEditable)) {
    return NextResponse.json({ ok: false, code: 'ENV_KEY_NOT_ALLOWED' }, { status: 400 });
  }
  if (requirement.group && padiraDisabledSystemForEnvGroup(requirement.group)) {
    return NextResponse.json({ ok: false, code: 'PADIRA_SYSTEM_DISABLED' }, { status: 409 });
  }
  if (parsed.data.key === 'SITE_CONFIG_ENCRYPTION_KEY') {
    return NextResponse.json({ ok: false, code: 'BOOTSTRAP_SECRET_NOT_EDITABLE' }, { status: 400 });
  }

  try {
    await connectMongoose();
    const before = await getSiteConfig();
    if (!requirement.secret) {
      const validationError = validateEditableValue(requirement, parsed.data.value);
      if (validationError) {
        return NextResponse.json(
          { ok: false, code: 'INVALID_ENV_VALUE', error: validationError },
          { status: 400 },
        );
      }
      const existingValues =
        before?.envValues && typeof before.envValues === 'object'
          ? (before.envValues as Record<string, unknown>)
          : {};
      await updateSiteConfig({
        envValues: { ...existingValues, [parsed.data.key]: parsed.data.value },
      });
      process.env[parsed.data.key] = parsed.data.value;
      logAuditLater({
        action: 'update',
        entity: 'settings:site-config-value',
        summary: `ویرایش runtime متغیر ${parsed.data.key}`,
        actor: actorFromUser(actor),
        severity: 'high',
        ...requestContext(request),
      });
      return NextResponse.json({
        ok: true,
        key: parsed.data.key,
        configured: true,
        requiresRestart: false,
        runtimeApplied: true,
        value: parsed.data.value,
      });
    }
    const existing =
      before?.envSecrets && typeof before.envSecrets === 'object'
        ? (before.envSecrets as Record<string, unknown>)
        : {};
    await updateSiteConfig({
      envSecrets: { ...existing, [parsed.data.key]: await sealEnvSecret(parsed.data.value) },
    });
    process.env[parsed.data.key] = parsed.data.value;
    logAuditLater({
      action: 'update',
      entity: 'settings:site-config-secret',
      summary: `جایگزینی secret متغیر ${parsed.data.key}`,
      actor: actorFromUser(actor),
      severity: 'high',
      ...requestContext(request),
    });
    return NextResponse.json({
      ok: true,
      key: parsed.data.key,
      configured: true,
      requiresRestart: false,
      runtimeApplied: true,
      maskedValue: '[configured]',
    });
  } catch (error) {
    console.error(
      'Failed to persist site config secret',
      error instanceof Error ? error.message : error,
    );
    return NextResponse.json({ ok: false, code: 'SECRET_STORE_UNAVAILABLE' }, { status: 503 });
  }
}
