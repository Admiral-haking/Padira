import mongoose, { Schema, type InferSchemaType } from 'mongoose';

/**
 * "Everything up to this instant has been successfully synced."
 *
 * The stock push used to derive its window from `now − 1h` on every run. That is
 * only correct while the pusher keeps up: once a run is delayed past an hour —
 * which happened routinely when the ~2h catalog pull starved the worker — every
 * stock change older than the window was skipped and NEVER retried, so
 * marketplaces kept listing quantities the site had already sold.
 *
 * A persisted watermark removes the time dependency: the next run always covers
 * `[cursor, now]` no matter how long it waited. It advances only after a run
 * whose pushes all succeeded, so a failure re-covers the same range instead of
 * stepping over it.
 */
const syncWatermarkSchema = new Schema(
  {
    /** Logical stream name, e.g. `stock-to-services`. */
    key: { type: String, required: true, unique: true, trim: true },
    /** Everything with `updatedAt <= cursor` is confirmed pushed. */
    cursor: { type: Date, required: true },
    /** Last time the cursor actually moved — for staleness alerting. */
    advancedAt: { type: Date },
  },
  { timestamps: true },
);

export type SyncWatermarkSchema = InferSchemaType<typeof syncWatermarkSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const SyncWatermarkModel =
  (mongoose.models.SyncWatermark as mongoose.Model<SyncWatermarkSchema>) ||
  mongoose.model<SyncWatermarkSchema>('SyncWatermark', syncWatermarkSchema, 'sync_watermarks');

export default SyncWatermarkModel;
