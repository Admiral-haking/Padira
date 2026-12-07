import { describe, expect, it } from 'vitest';

import {
  DEFAULT_RECENCY_DAYS,
  isWalkInSegment,
  walkInSegmentFilter,
  WALK_IN_SEGMENT_LABELS,
  WALK_IN_SEGMENTS,
} from '@/services/crm/walk-in-segments';

const SITE = 'saraye-hamid';

describe('who a campaign reaches', () => {
  it('always scopes to one store', () => {
    // The two shops share a database. An unscoped campaign would text people who
    // never visited the store that sent it.
    for (const segment of Object.values(WALK_IN_SEGMENTS)) {
      expect(walkInSegmentFilter(segment, { siteKey: SITE }).siteKey).toBe(SITE);
    }
  });

  it('defines a first-timer as the exact complement of returning', () => {
    const filter = walkInSegmentFilter('firstTime', { siteKey: SITE });
    // NOT `$lte: 1`. A comparison operator never matches a document where the
    // field is absent, so `$lte` silently skipped every legacy row with no
    // visitCount — those people belonged to no segment and could never be
    // reached. Verified against real data: `$lte` found 2 of 3, `$not/$gt` finds 3.
    expect(filter.visitCount).toEqual({ $not: { $gt: 1 } });
  });

  it('treats a returning customer as more than one visit', () => {
    expect(walkInSegmentFilter('returning', { siteKey: SITE }).visitCount).toEqual({ $gt: 1 });
  });

  it('partitions everyone into exactly one of first-time or returning', () => {
    const first = walkInSegmentFilter('firstTime', { siteKey: SITE }).visitCount as {
      $not: { $gt: number };
    };
    const back = walkInSegmentFilter('returning', { siteKey: SITE }).visitCount as { $gt: number };
    // One is the literal negation of the other, so no row can fall between them
    // or into both — including rows with no visitCount at all.
    expect(first.$not).toEqual(back);
  });

  it('splits recent and lapsed on the same instant', () => {
    const recent = walkInSegmentFilter('recent', { siteKey: SITE, recencyDays: 30 })
      .lastVisitAt as { $gte: Date };
    const lapsed = walkInSegmentFilter('lapsed', { siteKey: SITE, recencyDays: 30 })
      .lastVisitAt as { $lt: Date };
    // Same cut-off, opposite sides: everyone lands in exactly one of the two.
    expect(Math.abs(recent.$gte.getTime() - lapsed.$lt.getTime())).toBeLessThan(1000);
  });

  it('honours a custom recency window', () => {
    const sevenDays = walkInSegmentFilter('recent', { siteKey: SITE, recencyDays: 7 })
      .lastVisitAt as { $gte: Date };
    const ninetyDays = walkInSegmentFilter('recent', { siteKey: SITE, recencyDays: 90 })
      .lastVisitAt as { $gte: Date };
    expect(sevenDays.$gte.getTime()).toBeGreaterThan(ninetyDays.$gte.getTime());
  });

  it('falls back to the default window for a nonsense value', () => {
    const bad = walkInSegmentFilter('recent', { siteKey: SITE, recencyDays: -5 }).lastVisitAt as {
      $gte: Date;
    };
    const good = walkInSegmentFilter('recent', {
      siteKey: SITE,
      recencyDays: DEFAULT_RECENCY_DAYS,
    }).lastVisitAt as { $gte: Date };
    expect(Math.abs(bad.$gte.getTime() - good.$gte.getTime())).toBeLessThan(1000);
  });

  it('adds no extra condition for "everyone"', () => {
    expect(walkInSegmentFilter('all', { siteKey: SITE })).toEqual({ siteKey: SITE });
  });
});

describe('segment validation', () => {
  it('accepts every real segment', () => {
    for (const segment of Object.values(WALK_IN_SEGMENTS)) {
      expect(isWalkInSegment(segment)).toBe(true);
    }
  });

  it('rejects anything else, so a bad request cannot widen the audience', () => {
    for (const value of ['everyone', '', null, undefined, 42, {}]) {
      expect(isWalkInSegment(value)).toBe(false);
    }
  });

  it('labels every segment for the operator', () => {
    for (const segment of Object.values(WALK_IN_SEGMENTS)) {
      expect(WALK_IN_SEGMENT_LABELS[segment]?.length).toBeGreaterThan(0);
    }
  });
});
