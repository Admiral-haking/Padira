import mongoose, { Schema, type ClientSession, type InferSchemaType } from 'mongoose';

const integrationEventOutboxSchema = new Schema(
  {
    eventId: { type: String, required: true, unique: true, index: true },
    eventType: { type: String, required: true, index: true },
    eventVersion: { type: String, required: true },
    ecosystemId: { type: String, required: true },
    componentId: { type: String, required: true, index: true },
    siteId: { type: String, required: true, index: true },
    aggregateType: { type: String, required: true },
    aggregateId: { type: String, required: true, index: true },
    correlationId: { type: String, required: true, index: true },
    occurredAt: { type: Date, required: true, index: true },
    payload: { type: Schema.Types.Mixed, required: true },
    status: {
      type: String,
      enum: ['pending', 'delivering', 'delivered', 'failed'],
      default: 'pending',
      index: true,
    },
    attempts: { type: Number, default: 0 },
    nextAttemptAt: { type: Date, default: null, index: true },
    deliveryLeaseUntil: { type: Date, default: null, index: true },
    deliveredAt: { type: Date, default: null },
    lastError: { type: String, default: null },
  },
  { collection: 'ai_integration_event_outbox', timestamps: true, strict: true },
);

integrationEventOutboxSchema.index({ status: 1, nextAttemptAt: 1, occurredAt: 1 });
integrationEventOutboxSchema.index({ siteId: 1, occurredAt: -1 });

export type IntegrationEventOutboxDocument = InferSchemaType<
  typeof integrationEventOutboxSchema
> & {
  _id: mongoose.Types.ObjectId;
};

const IntegrationEventOutboxModel =
  (mongoose.models.IntegrationEventOutbox as mongoose.Model<IntegrationEventOutboxDocument>) ||
  mongoose.model<IntegrationEventOutboxDocument>(
    'IntegrationEventOutbox',
    integrationEventOutboxSchema,
  );

export type IntegrationEventOutboxInput = Omit<
  IntegrationEventOutboxDocument,
  | '_id'
  | 'createdAt'
  | 'updatedAt'
  | 'status'
  | 'attempts'
  | 'nextAttemptAt'
  | 'deliveredAt'
  | 'deliveryLeaseUntil'
  | 'lastError'
>;

/**
 * Call this from the same Mongo transaction as the business write.
 * It is deliberately not called by AI discovery routes or by an unverified repair path.
 */
export async function enqueueIntegrationEvent(
  input: IntegrationEventOutboxInput,
  session?: ClientSession,
): Promise<{ inserted: boolean }> {
  if (input.eventType.endsWith('.deleted') && input.payload?.deleted !== true) {
    throw new Error('integration_deletion_event_requires_tombstone');
  }
  const result = await IntegrationEventOutboxModel.updateOne(
    { eventId: input.eventId },
    {
      $setOnInsert: {
        ...input,
        status: 'pending',
        attempts: 0,
        nextAttemptAt: null,
        deliveredAt: null,
        lastError: null,
      },
    },
    { upsert: true, ...(session ? { session } : {}) },
  ).exec();
  return { inserted: result.upsertedCount > 0 };
}

export default IntegrationEventOutboxModel;
