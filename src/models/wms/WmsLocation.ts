import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const COLLECTION = 'wmslocations';

const wmsLocationSchema = new Schema(
  {
    warehouseCode: { type: String, required: true, trim: true, default: 'MAIN', index: true },
    zoneCode: { type: String, required: true, trim: true, index: true },
    aisleCode: { type: String, required: true, trim: true },
    rackCode: { type: String, required: true, trim: true },
    bayCode: { type: String, required: true, trim: true },
    tierCode: { type: String, required: true, trim: true },
    binCode: { type: String, required: true, trim: true, unique: true },
    type: {
      type: String,
      enum: [
        'rack',
        'shelf',
        'row',
        'pallet',
        'bulk',
        'dock',
        'buffer',
        'cold-room',
        'qc-hold',
        'aisle',
        'column',
        'wall',
      ],
      default: 'rack',
      index: true,
    },
    position: {
      x: { type: Number, required: true },
      y: { type: Number, required: true, default: 0 },
      z: { type: Number, required: true },
    },
    rotationY: { type: Number, default: 0 },
    dimensions: {
      width: { type: Number, required: true, min: 0.1 },
      height: { type: Number, required: true, min: 0.1 },
      depth: { type: Number, required: true, min: 0.1 },
    },
    capacity: {
      maxUnits: { type: Number, min: 0 },
      maxWeightKg: { type: Number, min: 0 },
    },
    traits: { type: [String], default: [] },
    active: { type: Boolean, default: true, index: true },
    /** Transactional mutex for capacity-sensitive balance writes. */
    inventoryVersion: { type: Number, required: true, default: 0, select: false },
  },
  { timestamps: true, collection: COLLECTION },
);

wmsLocationSchema.index({ warehouseCode: 1, zoneCode: 1, aisleCode: 1, rackCode: 1 });

export type WmsLocation = InferSchemaType<typeof wmsLocationSchema>;
export type WmsLocationDocument = mongoose.HydratedDocument<WmsLocation>;

const WmsLocationModel: mongoose.Model<WmsLocationDocument> =
  (mongoose.models.WmsLocation as mongoose.Model<WmsLocationDocument>) ||
  mongoose.model<WmsLocationDocument>('WmsLocation', wmsLocationSchema);

export default WmsLocationModel;
