import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const backgroundRequestSchema = new Schema(
  {
    requestKey: { type: String, required: true, unique: true, index: true },
    kind: { type: String, required: true, index: true },
    payload: { type: Schema.Types.Mixed, required: true },
    status: {
      type: String,
      enum: [
        'accepted',
        'queued',
        'running',
        'succeeded',
        'partial',
        'pending_reconciliation',
        'timeout_unknown',
        'failed',
        'cancelled',
        'blocked',
      ],
      default: 'accepted',
      index: true,
    },
    executor: { type: String, default: 'pending' },
    attempts: { type: Number, default: 0 },
    lastError: { type: String, default: null },
    result: { type: Schema.Types.Mixed, default: null },
    acceptedAt: { type: Date, required: true },
    completedAt: { type: Date, default: null },
  },
  { collection: 'background_requests', timestamps: true, strict: true },
);

export type BackgroundRequestDocument = InferSchemaType<typeof backgroundRequestSchema> & {
  _id: mongoose.Types.ObjectId;
};

const BackgroundRequestModel =
  (mongoose.models.BackgroundRequest as mongoose.Model<BackgroundRequestDocument>) ||
  mongoose.model<BackgroundRequestDocument>('BackgroundRequest', backgroundRequestSchema);

export async function recordBackgroundRequest(input: {
  requestKey: string;
  kind: string;
  payload: Record<string, unknown>;
}): Promise<{ inserted: boolean; id: string }> {
  const result = await BackgroundRequestModel.updateOne(
    { requestKey: input.requestKey },
    {
      $setOnInsert: {
        ...input,
        status: 'accepted',
        executor: 'pending',
        attempts: 0,
        lastError: null,
        acceptedAt: new Date(),
        completedAt: null,
      },
    },
    { upsert: true },
  ).exec();

  const row = await BackgroundRequestModel.findOne(
    { requestKey: input.requestKey },
    { _id: 1 },
  ).lean();
  if (!row?._id) throw new Error('background_request_not_persisted');
  return { inserted: result.upsertedCount > 0, id: String(row._id) };
}

export async function completeBackgroundRequest(input: {
  requestKey: string;
  status:
    | 'succeeded'
    | 'partial'
    | 'pending_reconciliation'
    | 'timeout_unknown'
    | 'failed'
    | 'blocked';
  executor: string;
  error?: string;
  result?: unknown;
}): Promise<void> {
  await BackgroundRequestModel.updateOne(
    { requestKey: input.requestKey },
    {
      $set: {
        status: input.status,
        executor: input.executor,
        completedAt: new Date(),
        lastError: input.error ?? null,
        result: input.result ?? null,
      },
    },
  ).exec();
}

export async function updateBackgroundRequestSnapshot(input: {
  id: string;
  status?:
    | 'accepted'
    | 'queued'
    | 'running'
    | 'succeeded'
    | 'partial'
    | 'pending_reconciliation'
    | 'timeout_unknown'
    | 'failed'
    | 'cancelled'
    | 'blocked';
  executor?: string;
  result?: unknown;
  error?: string | null;
}) {
  const $set: Record<string, unknown> = { updatedAt: new Date() };
  if (input.status) $set.status = input.status;
  if (input.executor) $set.executor = input.executor;
  if (input.result !== undefined) $set.result = input.result;
  if (input.error !== undefined) $set.lastError = input.error;
  if (
    input.status &&
    [
      'succeeded',
      'partial',
      'pending_reconciliation',
      'timeout_unknown',
      'failed',
      'cancelled',
      'blocked',
    ].includes(input.status)
  )
    $set.completedAt = new Date();
  return BackgroundRequestModel.updateOne({ _id: input.id }, { $set }).exec();
}

export async function getBackgroundRequest(id: string) {
  return BackgroundRequestModel.findById(id).lean();
}

export async function listBackgroundRequests(
  input: {
    kinds?: string[];
    limit?: number;
  } = {},
) {
  const filter = input.kinds?.length ? { kind: { $in: input.kinds } } : {};
  return BackgroundRequestModel.find(filter)
    .sort({ acceptedAt: -1 })
    .limit(Math.min(500, Math.max(1, input.limit ?? 100)))
    .lean();
}

export async function cancelBackgroundRequest(id: string) {
  return BackgroundRequestModel.updateOne(
    { _id: id, status: { $in: ['accepted', 'running'] } },
    { $set: { status: 'cancelled', completedAt: new Date(), executor: 'site-request' } },
  ).exec();
}

export default BackgroundRequestModel;
