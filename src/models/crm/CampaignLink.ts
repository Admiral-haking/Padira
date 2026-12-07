import { model, models, Schema, type HydratedDocument, type Model } from 'mongoose';

export type CampaignLinkVariant = { variantId: string; quantity: number };

export interface CampaignLinkSchema {
  siteKey: string;
  name: string;
  slug: string;
  variants: CampaignLinkVariant[];
  coupon?: string;
  gateway: string;
  source: string;
  medium: string;
  expiresAt?: Date;
  active: boolean;
  clicks: number;
  createdBy?: string;
  createdAt: Date;
  updatedAt: Date;
}

export type CampaignLinkDocument = HydratedDocument<CampaignLinkSchema>;

const schema = new Schema<CampaignLinkSchema>(
  {
    siteKey: { type: String, required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 160 },
    slug: { type: String, required: true, trim: true, maxlength: 100 },
    variants: {
      type: [{ variantId: { type: String, required: true }, quantity: { type: Number, min: 1 } }],
      required: true,
    },
    coupon: { type: String, trim: true, maxlength: 40 },
    gateway: { type: String, required: true, default: 'zarinpal' },
    source: { type: String, required: true, default: 'campaign' },
    medium: { type: String, required: true, default: 'social' },
    expiresAt: Date,
    active: { type: Boolean, default: true, index: true },
    clicks: { type: Number, default: 0, min: 0 },
    createdBy: String,
  },
  { timestamps: true, collection: 'campaign_links' },
);

schema.index({ siteKey: 1, slug: 1 }, { unique: true });
schema.index({ siteKey: 1, createdAt: -1 });

const CampaignLinkModel: Model<CampaignLinkSchema> =
  models.CampaignLink || model<CampaignLinkSchema>('CampaignLink', schema);

export default CampaignLinkModel;
