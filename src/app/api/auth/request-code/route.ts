import { NextRequest, NextResponse } from 'next/server';
import { customAlphabet } from 'nanoid';
import { connectMongoose } from '@/lib/mongoose';
import { jsonError } from '@/lib/http';
import { requestCodeSchema } from '@/lib/schemas';
import { sendLoginCode } from '@/lib/sms';
import { reserveSmsBudget } from '@/lib/sms-budget';
import { guardPublicWrite, noStoreJson } from '@/lib/public-write-guard';
import LoginCodeModel from '@/business/model-access/LoginCode';
import { logAuditLater, requestContext } from '@/observability/audit-log';
import { hashLoginCode, LOGIN_CODE_LENGTH } from '@/auth/login-code';
import { getDevLoginFallbackConfig, isDevLoginFallbackPhone } from '@/auth/dev-login-fallback';

const otp = customAlphabet('0123456789', LOGIN_CODE_LENGTH);
const CODE_TTL_MS = 5 * 60 * 1000;
const REQUEST_COOLDOWN_MS = 60 * 1000;

export const runtime = 'nodejs';

export async function POST(req: NextRequest): Promise<NextResponse> {
  const guarded = guardPublicWrite(req, 'auth:request-code', 5);
  if (guarded) return guarded;

  let payload: unknown;
  try {
    payload = await req.json();
  } catch {
    return jsonError(400, 'Invalid JSON body');
  }

  const parsed = requestCodeSchema.safeParse(payload);
  if (!parsed.success) {
    return jsonError(400, 'Invalid phone number');
  }

  const { phone } = parsed.data;
  const now = new Date();

  await connectMongoose();

  const existing = await LoginCodeModel.findOne({ phone }).exec();
  if (existing && existing.lastRequestedAt) {
    const elapsed = now.getTime() - existing.lastRequestedAt.getTime();
    if (elapsed < REQUEST_COOLDOWN_MS) {
      return jsonError(429, 'Code already requested, please wait before retrying');
    }
  }

  const fallback = getDevLoginFallbackConfig();
  const useDevFallback = Boolean(fallback && isDevLoginFallbackPhone(phone));
  const code = useDevFallback && fallback ? fallback.code : otp();
  const expiresAt = new Date(now.getTime() + CODE_TTL_MS);

  if (!useDevFallback) {
    // Global backstop against SMS toll-fraud: even if per-IP / per-phone limits are
    // evaded, total SMS spend per hour/day is hard-capped. Consumed only after the
    // per-phone cooldown above, so legitimate resend attempts don't burn budget.
    const budget = await reserveSmsBudget(now);
    if (!budget.allowed) {
      return jsonError(503, 'SMS temporarily unavailable, please try again later');
    }

    try {
      await sendLoginCode(phone, code);
    } catch {
      // Never expose provider messages: they may contain vendor diagnostics or
      // credentials. Keep the public contract stable and record only a safe,
      // non-sensitive reason for operators.
      logAuditLater({
        action: 'other',
        entity: 'auth',
        entityLabel: phone,
        summary: 'ارسال کد ورود توسط سرویس پیامک ناموفق بود',
        actor: { phone, roles: ['customer'] },
        severity: 'medium',
        metadata: { event: 'otp_delivery_rejected', provider: 'sms' },
        ...requestContext(req),
      });
      return jsonError(502, 'ارسال کد تأیید موقتاً ممکن نیست؛ دوباره تلاش کنید');
    }
  }

  await LoginCodeModel.findOneAndUpdate(
    { phone },
    {
      phone,
      code: hashLoginCode(phone, code),
      expiresAt,
      attempts: 0,
      lastRequestedAt: now,
    },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  ).exec();

  logAuditLater({
    action: 'other',
    entity: 'auth',
    entityLabel: phone,
    summary: `درخواست کد ورود برای ${phone}`,
    actor: { phone, roles: ['customer'] },
    severity: 'low',
    metadata: { phone, delivery: useDevFallback ? 'dev-fallback' : 'sms' },
    ...requestContext(req),
  });

  return noStoreJson({ ok: true, manualEntry: useDevFallback });
}
