import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const COLLECTION = 'faratamas_calls';

const faratamasCallSchema = new Schema(
  {
    providerCallId: { type: String, required: true, trim: true, unique: true, index: true },
    callId: { type: String, trim: true },
    phoneNumber: { type: String, trim: true },
    direction: {
      type: String,
      enum: ['incoming', 'outgoing', 'internal', 'unknown'],
      required: true,
      default: 'unknown',
      index: true,
    },
    status: {
      type: String,
      enum: ['answered', 'no_answer', 'busy', 'failed', 'cancelled', 'unknown'],
      required: true,
      default: 'unknown',
      index: true,
    },
    providerCallDate: { type: String, trim: true, index: true },
    occurredAtUtc: { type: Date, index: true },
    durationSeconds: { type: Number, min: 0 },
    talkSeconds: { type: Number, min: 0 },
    answered: { type: Boolean },
    extensionNumber: { type: String, trim: true, index: true },
    lineNumber: { type: String, trim: true },
    lineCityCode: { type: String, trim: true },
    lineLocalNumber: { type: String, trim: true },
    hasRecording: { type: Boolean, default: false },
    source: { type: String, enum: ['api', 'webhook'], required: true, index: true },
    lastEventKey: { type: String, trim: true, index: true },
    lastSyncedAt: { type: Date, index: true },
  },
  { timestamps: true, collection: COLLECTION },
);

faratamasCallSchema.index({ createdAt: -1 });
faratamasCallSchema.index({ status: 1, providerCallDate: -1 });
faratamasCallSchema.index({ extensionNumber: 1, providerCallDate: -1 });

export type FaratamasCall = InferSchemaType<typeof faratamasCallSchema>;
export type FaratamasCallDocument = mongoose.HydratedDocument<FaratamasCall>;

const FaratamasCallModel: mongoose.Model<FaratamasCallDocument> =
  (mongoose.models.FaratamasCall as mongoose.Model<FaratamasCallDocument>) ||
  mongoose.model<FaratamasCallDocument>('FaratamasCall', faratamasCallSchema);

export default FaratamasCallModel;
