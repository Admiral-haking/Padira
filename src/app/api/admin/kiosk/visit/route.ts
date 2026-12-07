import { NextRequest, NextResponse } from 'next/server';

import { HttpError, requirePermission } from '@/lib/auth';
import { jsonError } from '@/lib/http';
import { connectMongoose } from '@/lib/mongoose';
import WalkInVisitModel from '@/business/model-access/crm/WalkInVisit';
import { sendWalkInWelcomeSms } from '@/lib/sms';
import { normalizeIranMobile } from '@/utils/iran-mobile';
import { getSiteSettingsKey } from '@/services/settings/settingsKey';
import { loadSiteInfo } from '@/lib/cache';

export const runtime = 'nodejs';

const SMS_RETRY_DELAYS_MS = [0, 350, 1200] as const;

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function buildWalkInSmsData(input: {
  phone: string;
  brand: string;
  visitCount: number;
  date: Date;
}): Record<string, unknown> {
  return {
    phone: input.phone,
    brand: input.brand,
    date: input.date.toLocaleDateString('fa-IR'),
    time: input.date.toLocaleTimeString('fa-IR', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }),
    visitCount: String(input.visitCount),
  };
}

async function sendWelcomeSmsWithRetry(
  phone: string,
  data: Record<string, unknown>,
): Promise<boolean> {
  for (const delay of SMS_RETRY_DELAYS_MS) {
    if (delay > 0) await wait(delay);
    try {
      const sent = await sendWalkInWelcomeSms(phone, data);
      if (sent) return true;
    } catch {
      // Try again below. The endpoint still returns a saved visit if the
      // provider or template is temporarily unavailable.
    }
  }
  return false;
}

/**
 * Records a phone number left by a walk-in customer at the in-store kiosk
 * (/admin/kiosk) and sends them the welcome SMS.
 *
 * The kiosk runs on a shared counter tablet, so this sits behind the same admin
 * auth as the rest of /api/admin — the tablet is signed in as staff once and then
 * locked into the kiosk screen.
 */
export async function POST(req: NextRequest) {
  try {
    // Staff work the counter, and `orders:read` is the permission they already
    // carry (see ROLE_PERMISSION_MAP).
    await requirePermission(req, 'orders:read');

    const body = (await req.json().catch(() => null)) as {
      phone?: unknown;
      marketingConsent?: unknown;
    } | null;
    const rawPhone = typeof body?.phone === 'string' ? body.phone : '';
    const phone = normalizeIranMobile(rawPhone);
    const marketingConsent = body?.marketingConsent === true;

    if (!phone) {
      return jsonError(400, 'شماره موبایل معتبر نیست.');
    }

    await connectMongoose();
    const siteKey = getSiteSettingsKey();
    const siteInfo = await loadSiteInfo().catch(() => null);
    const now = new Date();

    // Repeat visitors bump the counter rather than creating a duplicate row.
    const visit = await WalkInVisitModel.findOneAndUpdate(
      { phone, siteKey },
      {
        $inc: { visitCount: 1 },
        // Consent is affirmative and must never be silently revoked because a
        // returning customer did not tick the optional box on the kiosk.
        $set: { lastVisitAt: now, ...(marketingConsent ? { marketingConsent: true } : {}) },
        $setOnInsert: { phone, siteKey },
      },
      { new: true, upsert: true, setDefaultsOnInsert: true },
    ).lean();

    // On insert Mongo applies $inc from 0, and Mongoose skips the schema default
    // for a field an update operator already touches — so a first visit lands on
    // 1 and anything above that is someone coming back.
    const isReturning = (visit?.visitCount ?? 1) > 1;
    const visitCount = visit?.visitCount ?? 1;

    // Best-effort: an SMS failure must not lose the visit we just recorded, and
    // the customer should still see the thank-you screen.
    const smsSent = await sendWelcomeSmsWithRetry(
      phone,
      buildWalkInSmsData({
        phone,
        brand: siteInfo?.appName?.trim() || 'پادیرا',
        visitCount,
        date: now,
      }),
    );

    if (smsSent && !visit?.smsSent) {
      await WalkInVisitModel.updateOne({ phone, siteKey }, { $set: { smsSent: true } }).exec();
    }

    return NextResponse.json({ data: { smsSent, isReturning } });
  } catch (error) {
    if (error instanceof HttpError) {
      return jsonError(error.status, error.message);
    }
    console.error('kiosk visit failed', error);
    return jsonError(500, 'ثبت شماره انجام نشد.');
  }
}
