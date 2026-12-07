import { model, models, Schema } from 'mongoose';
const schema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    payload: { type: Schema.Types.Mixed, required: true },
    createdBy: { type: String },
  },
  { collection: 'bulk_variant_presets', timestamps: true },
);
schema.index({ name: 1, createdBy: 1 }, { unique: true });
export default (models.BulkVariantPreset as any) || model('BulkVariantPreset', schema);
