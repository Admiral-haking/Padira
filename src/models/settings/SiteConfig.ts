import mongoose, { Schema, type InferSchemaType } from 'mongoose';

const COLLECTION = 'site_config';

const smsTemplateSchema = new Schema(
  {
    template: { type: String, trim: true, default: undefined },
    message: { type: String, trim: true, default: undefined, maxlength: 1000 },
    variables: {
      type: [String],
      default: [],
      validate: (value: unknown[]) => Array.isArray(value),
    },
  },
  { _id: false },
);

const smartPopupStepSchema = new Schema(
  {
    title: { type: String, trim: true, default: '' },
    body: { type: String, trim: true, default: '' },
    imageUrl: { type: String, trim: true, default: '' },
    imageMediaId: { type: String, trim: true, default: '' },
    actionLabel: { type: String, trim: true, default: '' },
    actionHref: { type: String, trim: true, default: '' },
    aiTextPrompt: { type: String, trim: true, default: '' },
    aiImagePrompt: { type: String, trim: true, default: '' },
  },
  { _id: false },
);

const smartPopupSchema = new Schema(
  {
    enabled: { type: Boolean, default: false },
    version: { type: String, trim: true, default: '1' },
    showOnce: { type: Boolean, default: true },
    delayMs: { type: Number, min: 0, default: 1200 },
    pages: { type: [String], default: [] },
    steps: { type: [smartPopupStepSchema], default: [] },
  },
  { _id: false },
);

const siteConfigSchema = new Schema(
  {
    siteKey: { type: String, required: true, default: 'default', unique: true, index: true },
    isOnboardingComplete: { type: Boolean, default: false },
    requiredKeys: { type: [String], default: undefined },
    values: { type: Schema.Types.Mixed, default: {} },
    /** Encrypted deployment secrets; never serialize this field to the browser. */
    envSecrets: { type: Schema.Types.Mixed, default: {} },
    /** Site-admin editable non-secret runtime values; never use for credentials. */
    envValues: { type: Schema.Types.Mixed, default: {} },
    /**
     * Free text sent to a walk-in customer who leaves their number at the kiosk.
     *
     * Deliberately NOT part of `smsTemplates`: that field binds a Ghasedak
     * APPROVED template (an id plus ordered variables), whereas the kiosk message
     * goes out through the plain single-SMS endpoint and is therefore ordinary
     * text the shop can rewrite whenever it likes. `{phone}` is substituted at
     * send time; everything else is sent verbatim.
     */
    walkInMessage: { type: String, trim: true, default: undefined },
    smsTemplates: {
      orderConfirmation: { type: smsTemplateSchema, default: undefined },
      paymentReceipt: { type: smsTemplateSchema, default: undefined },
      orderProcessing: { type: smsTemplateSchema, default: undefined },
      loginCode: { type: smsTemplateSchema, default: undefined },
      shipmentTracking: { type: smsTemplateSchema, default: undefined },
      courierSnapp: { type: smsTemplateSchema, default: undefined },
      courierMotor: { type: smsTemplateSchema, default: undefined },
      orderCompleted: { type: smsTemplateSchema, default: undefined },
      reviewRequest: { type: smsTemplateSchema, default: undefined },
      stockNotification: { type: smsTemplateSchema, default: undefined },
      /** Sent to walk-in customers who leave their number at the in-store kiosk. */
      walkInWelcome: { type: smsTemplateSchema, default: undefined },
    },
    smartPopup: { type: smartPopupSchema, default: undefined },
  },
  { timestamps: true },
);

export type SiteConfigDocument = InferSchemaType<typeof siteConfigSchema> & {
  _id: mongoose.Types.ObjectId;
};

export const SiteConfigModel =
  (mongoose.models.SiteConfig as mongoose.Model<SiteConfigDocument>) ||
  mongoose.model<SiteConfigDocument>('SiteConfig', siteConfigSchema, COLLECTION);
