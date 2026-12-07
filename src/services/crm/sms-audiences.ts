import { Types } from 'mongoose';

import UserModel from '@/business/model-access/User';
import { InvoiceModel } from '@/business/model-access/orders/Invoice';
import WalkInVisitModel from '@/business/model-access/crm/WalkInVisit';
import { connectMongoose } from '@/lib/mongoose';
import { currentSiteKey } from '@/services/settings/siteScope';
import {
  collectWalkInSegmentPhones,
  countWalkInSegment,
  isWalkInSegment,
  type WalkInSegment,
  WALK_IN_SEGMENT_LABELS,
} from './walk-in-segments';

export type SmsAudienceSegment = WalkInSegment | 'registered' | 'buyers' | 'allConsented';

export const SMS_AUDIENCE_LABELS: Record<SmsAudienceSegment, string> = {
  ...WALK_IN_SEGMENT_LABELS,
  registered: 'کاربران ثبت‌نام‌شده دارای رضایت',
  buyers: 'خریداران دارای رضایت',
  allConsented: 'همهٔ مخاطبان دارای رضایت',
};

export function isSmsAudienceSegment(value: unknown): value is SmsAudienceSegment {
  return (
    value === 'registered' ||
    value === 'buyers' ||
    value === 'allConsented' ||
    isWalkInSegment(value)
  );
}

function uniquePhones(values: unknown[]): string[] {
  return Array.from(
    new Set(
      values.filter(
        (value): value is string => typeof value === 'string' && /^09\d{9}$/.test(value),
      ),
    ),
  );
}

async function consentedUsers(mode: 'registered' | 'buyers', limit: number): Promise<string[]> {
  await connectMongoose();
  let query: Record<string, unknown> = { smsMarketingConsent: true };
  if (mode === 'buyers') {
    const userIds = await InvoiceModel.distinct('userId', {
      site: currentSiteKey(),
      status: 'paid',
      userId: { $type: 'objectId' },
    });
    const ids = userIds.filter((id): id is Types.ObjectId => id instanceof Types.ObjectId);
    if (!ids.length) return [];
    query = { ...query, _id: { $in: ids } };
  }
  const users = await UserModel.find(query, { phone: 1 }).limit(limit).lean().exec();
  return uniquePhones(users.map((user) => user.phone));
}

/** Resolves every campaign audience centrally so UI previews and sending agree. */
export async function collectSmsAudiencePhones(
  segment: SmsAudienceSegment,
  options: { recencyDays?: number; limit?: number } = {},
): Promise<string[]> {
  const limit = Math.max(1, Math.min(Math.floor(options.limit ?? 5000), 20_000));
  if (isWalkInSegment(segment)) {
    // Existing walk-in campaign flow remains available. A consent migration for
    // historic kiosk records is intentionally not automatic.
    return collectWalkInSegmentPhones(segment, { recencyDays: options.recencyDays, limit });
  }
  if (segment === 'registered') return consentedUsers('registered', limit);
  if (segment === 'buyers') return consentedUsers('buyers', limit);

  const [walkIn, users] = await Promise.all([
    collectWalkInSegmentPhones('all', { recencyDays: options.recencyDays, limit }),
    consentedUsers('registered', limit),
  ]);
  return uniquePhones([...walkIn, ...users]).slice(0, limit);
}

export async function countSmsAudience(
  segment: SmsAudienceSegment,
  options: { recencyDays?: number } = {},
): Promise<number> {
  if (isWalkInSegment(segment)) return countWalkInSegment(segment, options);
  // Deduplication matters across kiosk/account records, so exact counts use the
  // same resolver as send rather than misleading operators with summed counts.
  return (await collectSmsAudiencePhones(segment, { ...options, limit: 20_000 })).length;
}
