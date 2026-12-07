import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const COLLECTION = 'wmswarehouses';

const wmsWarehouseSchema = new Schema(
  {
    code: { type: String, required: true, trim: true, unique: true, uppercase: true },
    name: { type: String, required: true, trim: true },
    address: { type: String, trim: true },
    ownerCode: { type: String, trim: true, default: 'OWN' },
    dimensions: {
      width: { type: Number, default: 42, min: 1 },
      depth: { type: Number, default: 28, min: 1 },
      height: { type: Number, default: 8, min: 1 },
    },
    active: { type: Boolean, default: true, index: true },
  },
  { timestamps: true, collection: COLLECTION },
);

export type WmsWarehouse = InferSchemaType<typeof wmsWarehouseSchema>;
export type WmsWarehouseDocument = mongoose.HydratedDocument<WmsWarehouse>;

const WmsWarehouseModel: mongoose.Model<WmsWarehouseDocument> =
  (mongoose.models.WmsWarehouse as mongoose.Model<WmsWarehouseDocument>) ||
  mongoose.model<WmsWarehouseDocument>('WmsWarehouse', wmsWarehouseSchema);

export default WmsWarehouseModel;
