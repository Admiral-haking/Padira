import SmsBudgetModel from '@/models/SmsBudget';

// Generous defaults meant to cap catastrophic runaway (toll-fraud), not to throttle
// normal login traffic. Tune to a few times your real peak via env.
const HOURLY_CAP = Number(process.env.SMS_HOURLY_CAP ?? 500);
const DAILY_CAP = Number(process.env.SMS_DAILY_CAP ?? 3_000);

const HOUR_MS = 3_600_000;
const DAY_MS = 86_400_000;

function hourKey(d: Date): string {
  return `h:${d.toISOString().slice(0, 13)}`; // "h:YYYY-MM-DDTHH"
}
function dayKey(d: Date): string {
  return `d:${d.toISOString().slice(0, 10)}`; // "d:YYYY-MM-DD"
}

async function bumpAndRead(bucket: string, ttlMs: number, now: Date): Promise<number> {
  const doc = await SmsBudgetModel.findOneAndUpdate(
    { bucket },
    { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date(now.getTime() + ttlMs) } },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  ).exec();
  return doc?.count ?? 0;
}

export interface SmsBudgetResult {
  allowed: boolean;
  scope?: 'hour' | 'day';
}

/**
 * Atomically reserve one SMS send against the global hourly + daily budget.
 * Returns `allowed:false` (with the exhausted scope) once either cap is hit.
 * The `$inc` with `new:true` is atomic per bucket, so concurrent callers each get
 * a distinct post-increment count — no double-spend. Counters may climb past the
 * cap while denied; that is harmless (they only feed a `>` comparison and expire
 * via TTL).
 */
export async function reserveSmsBudget(now: Date = new Date()): Promise<SmsBudgetResult> {
  const dayCount = await bumpAndRead(dayKey(now), 2 * DAY_MS, now);
  if (dayCount > DAILY_CAP) return { allowed: false, scope: 'day' };

  const hourCount = await bumpAndRead(hourKey(now), 3 * HOUR_MS, now);
  if (hourCount > HOURLY_CAP) return { allowed: false, scope: 'hour' };

  return { allowed: true };
}
