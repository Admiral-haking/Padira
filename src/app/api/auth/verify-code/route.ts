import { NextRequest, NextResponse } from 'next/server';
import { connectMongoose } from '@/lib/mongoose';
import { jsonError } from '@/lib/http';
import { verifyCodeSchema } from '@/lib/schemas';
import { signJwt, setAuthCookie } from '@/lib/auth';
import { guardPublicWrite, noStoreJson } from '@/lib/public-write-guard';
import LoginCodeModel from '@/business/model-access/LoginCode';
import UserModel from '@/business/model-access/User';
import { actorFromUser, logAuditLater, requestContext } from '@/observability/audit-log';
import { isDeveloperPhone } from '@/lib/developer-access';
import { verifyLoginCode } from '@/auth/login-code';
import { isDevLoginFallbackPhone, verifyDevLoginFallbackCode } from '@/auth/dev-login-fallback';

const MAX_ATTEMPTS = 5;

export const runtime = 'nodejs';

export async function POST(req: NextRequest): Promise<NextResponse> {
  const guarded = guardPublicWrite(req, 'auth:verify-code', 20);
  if (guarded) return guarded;

  let payload: unknown;
  try {
    payload = await req.json();
  } catch {
    return jsonError(400, 'Invalid JSON body');
  }

  const parsed = verifyCodeSchema.safeParse(payload);
  if (!parsed.success) {
    return jsonError(400, 'Invalid verification payload');
  }

  const { phone, code } = parsed.data;
  const now = new Date();

  await connectMongoose();

  const loginCode = await LoginCodeModel.findOne({ phone }).exec();
  if (!loginCode) {
    return jsonError(400, 'Verification code not found');
  }

  if (loginCode.expiresAt <= now) {
    await LoginCodeModel.deleteOne({ phone }).exec();
    return jsonError(400, 'Verification code expired');
  }

  const codeMatches =
    verifyLoginCode(phone, code, loginCode.code) ||
    (isDevLoginFallbackPhone(phone) && verifyDevLoginFallbackCode(phone, code));

  if (!codeMatches) {
    if (loginCode.attempts + 1 >= MAX_ATTEMPTS) {
      await LoginCodeModel.deleteOne({ phone }).exec();
      return jsonError(429, 'Too many invalid attempts');
    }

    await LoginCodeModel.updateOne({ phone }, { $inc: { attempts: 1 } }).exec();
    return jsonError(400, 'Invalid verification code');
  }

  await LoginCodeModel.deleteOne({ phone }).exec();

  const user = await UserModel.findOneAndUpdate(
    { phone },
    { $setOnInsert: { phone } },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  ).exec();

  if (!user) {
    return jsonError(500, 'Unable to create user');
  }

  // Developer access is granted only after successful OTP verification. The
  // configured phone is kept in runtime env, so it never becomes a client-side
  // bypass or a hardcoded account identifier.
  const developerPhone = isDeveloperPhone(user.phone);
  const roles = developerPhone
    ? Array.from(new Set([...user.roles, 'admin' as const]))
    : user.roles;
  if (developerPhone && roles.length !== user.roles.length) {
    user.roles = roles;
    await user.save();
  }

  const token = signJwt({
    sub: user._id.toString(),
    phone: user.phone,
    roles,
    permissions: user.permissions,
  });
  const response = noStoreJson({ ok: true, user: user.toJSON() });
  setAuthCookie(response, token);
  logAuditLater({
    action: 'login',
    entity: 'auth',
    entityId: String(user._id),
    entityLabel: user.phone,
    summary: `ورود کاربر ${user.phone}`,
    actor: actorFromUser(user),
    severity: 'low',
    ...requestContext(req),
  });
  return response;
}
