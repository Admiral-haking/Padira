import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const integrationConnectionSchema = new Schema(
  {
    connectionId: { type: String, required: true, unique: true, index: true },
    displayName: { type: String, required: true, trim: true, maxlength: 120 },
    provider: { type: String, required: true, trim: true, maxlength: 80 },
    status: {
      type: String,
      enum: ['disabled', 'configured', 'enabled', 'revoked'],
      default: 'disabled',
      index: true,
    },
    credentialRef: { type: String, required: true, trim: true, maxlength: 200 },
    credentialVersion: { type: Number, required: true, min: 1, default: 1 },
    credentialRotatedAt: { type: Date, default: null },
    credentialRevokedAt: { type: Date, default: null },
    scopes: { type: [String], default: [] },
    allowedComponents: { type: [String], default: [] },
    lastSuccessfulRequestAt: { type: Date, default: null },
    lastSuccessfulSyncAt: { type: Date, default: null },
    failureCount: { type: Number, default: 0, min: 0 },
    circuitState: { type: String, enum: ['closed', 'open', 'half-open'], default: 'closed' },
    ownerUserId: { type: String, required: true },
    updatedBy: { type: String, required: true },
  },
  { collection: 'ai_integration_connections', timestamps: true, strict: true },
);

export type IntegrationConnectionDocument = InferSchemaType<typeof integrationConnectionSchema> & {
  _id: mongoose.Types.ObjectId;
};

const IntegrationConnectionModel =
  (mongoose.models.IntegrationConnection as mongoose.Model<IntegrationConnectionDocument>) ||
  mongoose.model<IntegrationConnectionDocument>(
    'IntegrationConnection',
    integrationConnectionSchema,
  );

export default IntegrationConnectionModel;
