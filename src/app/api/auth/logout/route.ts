import { NextRequest, NextResponse } from 'next/server';
import { Types } from 'mongoose';
import { clearAuthCookie, getAuth } from '@/lib/auth';
import { connectMongoose } from '@/lib/mongoose';
import { guardPublicWrite, noStoreJson } from '@/lib/public-write-guard';
import UserModel from '@/business/model-access/User';
import { actorFromUser, logAuditLater, requestContext } from '@/observability/audit-log';

export const runtime = 'nodejs';

export async function POST(req: NextRequest): Promise<NextResponse> {
  const guarded = guardPublicWrite(req, 'auth:logout', 30);
  if (guarded) {
    // Even a rate-limited repeat request must expire the local session cookie.
    clearAuthCookie(guarded);
    return guarded;
  }
  const auth = getAuth(req);
  const response = noStoreJson({ ok: true });
  clearAuthCookie(response);

  // Signing out must never depend on MongoDB or the audit pipeline.  Previously
  // a transient database failure after `clearAuthCookie` made this handler throw
  // before the response reached the browser, leaving the session cookie intact.
  // The cookie is the authority for the session, so return it immediately and
  // keep the audit record strictly best-effort.
  if (auth?.sub && Types.ObjectId.isValid(auth.sub)) {
    void (async () => {
      try {
        await connectMongoose();
        const user = await UserModel.findById(new Types.ObjectId(auth.sub)).exec();
        logAuditLater({
          action: 'logout',
          entity: 'auth',
          entityId: auth.sub,
          entityLabel: user?.phone ?? auth.phone,
          summary: `خروج کاربر ${user?.phone ?? auth.phone}`,
          actor: actorFromUser(user ?? { id: auth.sub, phone: auth.phone, roles: auth.roles }),
          severity: 'low',
          ...requestContext(req),
        });
      } catch (error) {
        // Audit failure must not turn a successful logout into an error.
        console.error('logout audit failed', error);
      }
    })();
  }
  return response;
}
