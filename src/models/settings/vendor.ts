import { Document, Model, model, models, Schema, Types } from 'mongoose';
import { IServiceType } from './serviceInfo';

interface IService extends Document<Types.ObjectId> {
  service: IServiceType;
  /** Storefront that owns this marketplace connection. */
  siteKey?: string;
  vendors: string[];
}

const schema = new Schema<IService>({
  service: {
    type: String,
    enum: ['dgk', 'basalaam', 'snapp'],
    required: true,
  },
  siteKey: { type: String, trim: true, index: true },
  vendors: {
    type: [String],
    required: true,
  },
});

// Marketplace credentials are storefront-owned. A single shared `service`
// record made the Saraye Hamid process read (and sync) Padira's vendors.
schema.index({ service: 1, siteKey: 1 }, { unique: true, name: 'service_1_siteKey_1' });

const VendorModel: Model<IService> = models.Vendor || model<IService>('Vendor', schema);

export default VendorModel;

/** Upgrade the old global `{ service: 1 }` unique index without touching data. */
export async function ensureVendorIndexes() {
  try {
    const indexes = await VendorModel.collection.indexes();
    const legacy = indexes.find((index) => index.name === 'service_1');
    if (legacy?.unique) await VendorModel.collection.dropIndex('service_1');
  } catch (error: any) {
    if (error?.code !== 27 && error?.codeName !== 'IndexNotFound') throw error;
  }
  await VendorModel.collection.createIndex(
    { service: 1, siteKey: 1 },
    { unique: true, name: 'service_1_siteKey_1' },
  );
}
