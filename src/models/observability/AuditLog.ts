import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const COLLECTION = 'audit_logs';

const changeSchema = new Schema(
  {
    field: { type: String, required: true },
    before: { type: Schema.Types.Mixed },
    after: { type: Schema.Types.Mixed },
  },
  { _id: false },
);

const auditLogSchema = new Schema(
  {
    // What happened
    action: {
      type: String,
      enum: ['create', 'update', 'delete', 'login', 'logout', 'publish', 'other'],
      default: 'other',
      index: true,
    },
    // Which kind of resource was touched (product, order, user, ...)
    entity: { type: String, required: true, trim: true, index: true },
    entityId: { type: String, trim: true, index: true },
    entityLabel: { type: String, trim: true },
    // Human-readable summary, e.g. "قیمت محصول X از ۱۰۰ به ۱۲۰ تغییر کرد"
    summary: { type: String, trim: true },

    // Who did it
    actorId: { type: Schema.Types.ObjectId, index: true },
    actorName: { type: String, trim: true },
    actorPhone: { type: String, trim: true },
    actorRoles: { type: [String], default: [] },

    // Field-level diff
    changes: { type: [changeSchema], default: [] },

    // Request context
    route: { type: String, trim: true },
    method: { type: String, trim: true },
    ip: { type: String, trim: true },
    userAgent: { type: String, trim: true },
    requestId: { type: String, trim: true, index: true },
    sessionId: { type: String, trim: true, index: true },

    metadata: { type: Schema.Types.Mixed },
    rawPayload: { type: Schema.Types.Mixed },
    severity: {
      type: String,
      enum: ['low', 'medium', 'high', 'critical'],
      default: 'medium',
      index: true,
    },
    suspicious: { type: Boolean, default: false, index: true },
  },
  { timestamps: true },
);

auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ entity: 1, action: 1, createdAt: -1 });
auditLogSchema.index({ actorId: 1, createdAt: -1 });
auditLogSchema.index({ actorPhone: 1, createdAt: -1 });
auditLogSchema.index({ actorRoles: 1, createdAt: -1 });
auditLogSchema.index({ entity: 1, entityId: 1, createdAt: -1 });
auditLogSchema.index({ suspicious: 1, createdAt: -1 });
auditLogSchema.index({ severity: 1, createdAt: -1 });
auditLogSchema.index({ route: 1, createdAt: -1 });
auditLogSchema.index({ requestId: 1, createdAt: -1 });
auditLogSchema.index({ summary: 'text', entityLabel: 'text', actorName: 'text' });

export type AuditLogDocument = InferSchemaType<typeof auditLogSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const AuditLogModel =
  (mongoose.models.AuditLog as mongoose.Model<AuditLogDocument>) ||
  mongoose.model<AuditLogDocument>('AuditLog', auditLogSchema, COLLECTION);

let auditIndexPromise: Promise<void> | null = null;

export function ensureAuditLogIndexes(): Promise<void> {
  auditIndexPromise ??= Promise.all([
    AuditLogModel.collection.createIndex({ createdAt: -1 }),
    AuditLogModel.collection.createIndex({ entity: 1, action: 1, createdAt: -1 }),
    AuditLogModel.collection.createIndex({ actorId: 1, createdAt: -1 }),
    AuditLogModel.collection.createIndex({ actorPhone: 1, createdAt: -1 }),
    AuditLogModel.collection.createIndex({ actorRoles: 1, createdAt: -1 }),
    AuditLogModel.collection.createIndex({ entity: 1, entityId: 1, createdAt: -1 }),
    AuditLogModel.collection.createIndex({ suspicious: 1, createdAt: -1 }),
    AuditLogModel.collection.createIndex({ severity: 1, createdAt: -1 }),
    AuditLogModel.collection.createIndex({ route: 1, createdAt: -1 }),
    AuditLogModel.collection.createIndex({ requestId: 1, createdAt: -1 }),
  ])
    .then(() => undefined)
    .catch((error) => {
      auditIndexPromise = null;
      console.error('[audit-log] index ensure failed', error);
    });
  return auditIndexPromise;
}
