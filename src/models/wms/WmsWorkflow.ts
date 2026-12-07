import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const COLLECTION = 'wmsworkflows';

export type WmsWorkflowType =
  | 'receiving'
  | 'quality-control'
  | 'put-away'
  | 'cross-dock'
  | 'transfer'
  | 'allocation'
  | 'wave'
  | 'picking'
  | 'packing'
  | 'shipping'
  | 'cycle-count'
  | 'blocked-stock'
  | 'master-data'
  | 'serial-lot-tracking'
  | 'labor'
  | 'slotting'
  | 'automation'
  | 'yard-dock'
  | 'value-added-service'
  | 'replenishment'
  | 'predictive-analytics'
  | 'multi-warehouse'
  | 'iot'
  | 'reporting'
  | 'voice-picking';

const workflowLineSchema = new Schema(
  {
    productId: { type: Schema.Types.ObjectId, ref: 'Product' },
    variantId: { type: Schema.Types.ObjectId },
    sku: { type: String, trim: true },
    barcode: { type: String, trim: true },
    quantity: { type: Number, required: true, min: 0 },
    processedQuantity: { type: Number, min: 0, default: 0 },
    fromBinCode: { type: String, trim: true },
    toBinCode: { type: String, trim: true },
    lotNo: { type: String, trim: true },
    serialNo: { type: String, trim: true },
    expiresAt: { type: Date },
    status: {
      type: String,
      enum: ['open', 'allocated', 'in-progress', 'passed', 'failed', 'done', 'cancelled'],
      default: 'open',
    },
    reasonCode: { type: String, trim: true },
    metadata: { type: Schema.Types.Mixed },
  },
  { _id: false },
);

const wmsWorkflowSchema = new Schema(
  {
    type: {
      type: String,
      required: true,
      enum: [
        'receiving',
        'quality-control',
        'put-away',
        'cross-dock',
        'transfer',
        'allocation',
        'wave',
        'picking',
        'packing',
        'shipping',
        'cycle-count',
        'blocked-stock',
        'master-data',
        'serial-lot-tracking',
        'labor',
        'slotting',
        'automation',
        'yard-dock',
        'value-added-service',
        'replenishment',
        'predictive-analytics',
        'multi-warehouse',
        'iot',
        'reporting',
        'voice-picking',
      ],
      index: true,
    },
    code: { type: String, required: true, unique: true, trim: true },
    status: {
      type: String,
      enum: ['draft', 'open', 'planned', 'in-progress', 'blocked', 'completed', 'cancelled'],
      default: 'open',
      index: true,
    },
    priority: { type: Number, default: 50, min: 0, max: 100, index: true },
    warehouseCode: { type: String, required: true, trim: true, default: 'MAIN', index: true },
    ownerCode: { type: String, trim: true, default: 'OWN', index: true },
    sourceRef: { type: String, trim: true, index: true },
    assignedTo: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    dockCode: { type: String, trim: true },
    yardSlotCode: { type: String, trim: true },
    scheduledAt: { type: Date, index: true },
    startedAt: { type: Date },
    completedAt: { type: Date },
    dueAt: { type: Date, index: true },
    lines: { type: [workflowLineSchema], default: [] },
    metrics: {
      estimatedSeconds: { type: Number, min: 0 },
      actualSeconds: { type: Number, min: 0 },
      travelMeters: { type: Number, min: 0 },
      accuracyRate: { type: Number, min: 0, max: 1 },
    },
    automation: {
      provider: { type: String, trim: true },
      equipmentId: { type: String, trim: true },
      command: { type: String, trim: true },
      response: { type: Schema.Types.Mixed },
    },
    sensor: {
      deviceId: { type: String, trim: true },
      temperatureC: { type: Number },
      humidityPercent: { type: Number },
      batteryPercent: { type: Number },
    },
    voice: {
      transcript: { type: String, trim: true },
      intent: { type: String, trim: true },
      confidence: { type: Number, min: 0, max: 1 },
    },
    notes: { type: String, trim: true },
    metadata: { type: Schema.Types.Mixed },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true, collection: COLLECTION },
);

wmsWorkflowSchema.index({ type: 1, status: 1, priority: -1, dueAt: 1 });
wmsWorkflowSchema.index({ warehouseCode: 1, scheduledAt: 1 });

export type WmsWorkflow = InferSchemaType<typeof wmsWorkflowSchema>;
export type WmsWorkflowDocument = mongoose.HydratedDocument<WmsWorkflow>;

const WmsWorkflowModel: mongoose.Model<WmsWorkflowDocument> =
  (mongoose.models.WmsWorkflow as mongoose.Model<WmsWorkflowDocument>) ||
  mongoose.model<WmsWorkflowDocument>('WmsWorkflow', wmsWorkflowSchema);

export default WmsWorkflowModel;
