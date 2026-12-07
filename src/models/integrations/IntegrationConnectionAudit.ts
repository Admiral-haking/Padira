import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const integrationConnectionAuditSchema = new Schema(
  {
    connectionId: { type: String, required: true, index: true },
    action: {
      type: String,
      enum: ['created', 'updated', 'status_changed', 'credential_rotated', 'credential_revoked'],
      required: true,
    },
    actorUserId: { type: String, required: true },
    status: { type: String, required: true },
    requestId: { type: String, required: true, maxlength: 128 },
    traceId: { type: String, required: true, maxlength: 128 },
    occurredAt: { type: Date, required: true, default: Date.now, index: true },
  },
  { collection: 'ai_integration_connection_audit', strict: true, timestamps: true },
);
integrationConnectionAuditSchema.index(
  { occurredAt: 1 },
  { expireAfterSeconds: 60 * 60 * 24 * 365, name: 'integration_audit_retention' },
);

export type IntegrationConnectionAuditDocument = InferSchemaType<
  typeof integrationConnectionAuditSchema
> & { _id: mongoose.Types.ObjectId };

const IntegrationConnectionAuditModel =
  (mongoose.models
    .IntegrationConnectionAudit as mongoose.Model<IntegrationConnectionAuditDocument>) ||
  mongoose.model<IntegrationConnectionAuditDocument>(
    'IntegrationConnectionAudit',
    integrationConnectionAuditSchema,
  );

export default IntegrationConnectionAuditModel;
