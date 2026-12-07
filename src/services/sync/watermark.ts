import SyncWatermarkModel from '@/models/sync/SyncWatermark';

/**
 * Durable sync cursors. See {@link SyncWatermarkModel} for why the stock push
 * cannot use a wall-clock window.
 */

/**
 * How far back a first run (or a corrupted cursor) is allowed to reach.
 *
 * Without a floor, a missing cursor would make the first push scan the entire
 * catalog and hammer every marketplace API at once. With one, the first run does
 * a bounded catch-up and the periodic reconcile sweep covers anything older.
 */
export const WATERMARK_FLOOR_MS = 24 * 60 * 60 * 1000;

/**
 * The instant a run should resume from, and the instant it should cover up to.
 *
 * `until` is captured BEFORE the work starts: anything modified while the run is
 * in flight must fall into the NEXT window, not be silently marked as covered.
 */
export async function readWatermark(
  key: string,
  now: Date = new Date(),
): Promise<{ from: Date; until: Date }> {
  const floor = new Date(now.getTime() - WATERMARK_FLOOR_MS);
  const doc = await SyncWatermarkModel.findOne({ key }).lean();
  const stored = doc?.cursor ? new Date(doc.cursor) : undefined;

  const from =
    stored && Number.isFinite(stored.getTime()) && stored > floor && stored <= now ? stored : floor;

  return { from, until: now };
}

/**
 * Move the cursor forward. Call ONLY when every push in the window succeeded —
 * advancing past a failed range is exactly the bug this model exists to prevent.
 * Never moves backwards, so a late-finishing run cannot rewind a newer one.
 */
export async function advanceWatermark(key: string, until: Date): Promise<void> {
  await SyncWatermarkModel.updateOne(
    { key },
    {
      $max: { cursor: until },
      $set: { advancedAt: new Date() },
      $setOnInsert: { key },
    },
    { upsert: true },
  );
}

export const STOCK_PUSH_WATERMARK = 'stock-to-services';
