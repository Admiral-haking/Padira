import type { FilterQuery } from 'mongoose';

import WalkInVisitModel, { type WalkInVisitSchema } from '@/models/crm/WalkInVisit';
import { connectMongoose } from '@/lib/mongoose';
import { currentSiteKey } from '@/services/settings/siteScope';

/**
 * Audiences for a walk-in SMS campaign.
 *
 * Everything here is derived from data the kiosk already records — `visitCount`
 * and `lastVisitAt` — so no new tracking is needed to run a campaign. The kiosk
 * bumps `visitCount` instead of inserting a duplicate, which is precisely what
 * separates a first-timer from a regular.
 */
export const WALK_IN_SEGMENTS = {
  /** Everyone who has ever left a number at this store's counter. */
  all: 'all',
  /** Left their number for the first time — never seen before. */
  firstTime: 'firstTime',
  /** Has come back at least once (visitCount > 1). */
  returning: 'returning',
  /** Visited inside the recency window — currently engaged. */
  recent: 'recent',
  /** Has not been seen since the recency window — worth winning back. */
  lapsed: 'lapsed',
} as const;

export type WalkInSegment = (typeof WALK_IN_SEGMENTS)[keyof typeof WALK_IN_SEGMENTS];

export const WALK_IN_SEGMENT_LABELS: Record<WalkInSegment, string> = {
  all: 'همهٔ شماره‌ها',
  firstTime: 'تازه‌واردها (اولین مراجعه)',
  returning: 'مشتریان بازگشتی (بیش از یک مراجعه)',
  recent: 'مراجعهٔ اخیر',
  lapsed: 'مدتی است نیامده‌اند',
};

/** Default boundary between "recent" and "lapsed", in days. */
export const DEFAULT_RECENCY_DAYS = 30;

export function isWalkInSegment(value: unknown): value is WalkInSegment {
  return typeof value === 'string' && value in WALK_IN_SEGMENTS;
}

function daysAgo(days: number): Date {
  const safeDays = Number.isFinite(days) && days > 0 ? Math.floor(days) : DEFAULT_RECENCY_DAYS;
  return new Date(Date.now() - safeDays * 24 * 60 * 60 * 1000);
}

/**
 * Mongo filter for a segment, always scoped to the store asking.
 *
 * The site scope is not optional: پادیرا and پادیرا share this database, and
 * a campaign that reached the other shop's walk-ins would be sending marketing to
 * people who never visited the store that sent it.
 */
export function walkInSegmentFilter(
  segment: WalkInSegment,
  options: { recencyDays?: number; siteKey?: string } = {},
): FilterQuery<WalkInVisitSchema> {
  const siteKey = options.siteKey ?? currentSiteKey();
  const base: FilterQuery<WalkInVisitSchema> = { siteKey };

  switch (segment) {
    case 'firstTime':
      // Defined as the exact complement of `returning`, NOT as `$lte: 1`.
      //
      // A comparison operator never matches a document where the field is absent
      // — that is true of `$lte` as much as `$gt` — so `visitCount: { $lte: 1 }`
      // silently skipped every legacy row written before the field existed. Those
      // people belonged to no segment at all and could never be reached by any
      // campaign. `$not: { $gt: 1 }` matches missing fields, which makes the two
      // segments a real partition: everyone is in exactly one.
      return { ...base, visitCount: { $not: { $gt: 1 } } };
    case 'returning':
      return { ...base, visitCount: { $gt: 1 } };
    case 'recent':
      return {
        ...base,
        lastVisitAt: { $gte: daysAgo(options.recencyDays ?? DEFAULT_RECENCY_DAYS) },
      };
    case 'lapsed':
      return {
        ...base,
        lastVisitAt: { $lt: daysAgo(options.recencyDays ?? DEFAULT_RECENCY_DAYS) },
      };
    case 'all':
    default:
      return base;
  }
}

/** How many numbers a campaign would reach — shown before anything is sent. */
export async function countWalkInSegment(
  segment: WalkInSegment,
  options: { recencyDays?: number; siteKey?: string } = {},
): Promise<number> {
  await connectMongoose();
  return WalkInVisitModel.countDocuments({
    $and: [walkInSegmentFilter(segment, options), { marketingConsent: true }],
  }).exec();
}

/**
 * The phone numbers in a segment.
 *
 * `limit` is a guard rail, not paging: a campaign is a spend, and an accidental
 * send to the entire history is not something a shop can undo.
 */
export async function collectWalkInSegmentPhones(
  segment: WalkInSegment,
  options: { recencyDays?: number; siteKey?: string; limit?: number } = {},
): Promise<string[]> {
  await connectMongoose();
  const limit = Math.max(1, Math.min(Math.floor(options.limit ?? 5000), 20000));
  const rows = await WalkInVisitModel.find(
    { $and: [walkInSegmentFilter(segment, options), { marketingConsent: true }] },
    { phone: 1 },
  )
    .sort({ lastVisitAt: -1 })
    .limit(limit)
    .lean()
    .exec();

  return Array.from(
    new Set(
      rows
        .map((row) => (typeof row.phone === 'string' ? row.phone.trim() : ''))
        .filter((phone) => phone.length > 0),
    ),
  );
}
