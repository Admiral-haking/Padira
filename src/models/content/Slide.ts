import mongoose, { Schema, type InferSchemaType } from 'mongoose';

import {
  DEFAULT_SLIDE_DEVICE,
  DEFAULT_SLIDE_PLACEMENT,
  SLIDE_DEVICE_KEYS,
  SLIDE_PLACEMENT_KEYS,
} from '@/content/slide-placements';

export {
  SLIDE_PLACEMENTS,
  SLIDE_PLACEMENT_KEYS,
  DEFAULT_SLIDE_PLACEMENT,
  SLIDE_DEVICES,
  SLIDE_DEVICE_KEYS,
  DEFAULT_SLIDE_DEVICE,
  type SlidePlacement,
  type SlideDevice,
} from '@/content/slide-placements';

const COLLECTION = 'slides';

const slideSchema = new Schema(
  {
    siteKey: { type: String, required: false, trim: true, index: true },
    // Legacy field kept for backward compatibility with old documents.
    mediaId: { type: Schema.Types.ObjectId, required: false },
    mediaDesktopId: { type: Schema.Types.ObjectId, required: false },
    mediaMobileId: { type: Schema.Types.ObjectId, required: false },
    href: { type: String, required: true, trim: true },
    // Defaults to the hero so every slide that predates this field keeps
    // rendering exactly where it always did.
    placement: {
      type: String,
      enum: SLIDE_PLACEMENT_KEYS,
      default: DEFAULT_SLIDE_PLACEMENT,
      required: true,
    },
    /**
     * Which viewport this slide renders on. Defaults to `both` so every slide
     * written before this field existed keeps showing everywhere.
     */
    device: {
      type: String,
      enum: SLIDE_DEVICE_KEYS,
      default: DEFAULT_SLIDE_DEVICE,
      required: true,
    },
    /** Lower sorts first. Ties fall back to newest-first, as before. */
    position: { type: Number, default: 0 },
    /** Lets an operator retire a campaign without deleting its artwork. */
    active: { type: Boolean, default: true },
  },
  { timestamps: true },
);

slideSchema.index({ createdAt: -1 });
slideSchema.index({ siteKey: 1, placement: 1, active: 1, device: 1, position: 1 });

slideSchema.set('toJSON', {
  versionKey: false,
  transform: (_doc, ret: any) => {
    if (ret._id instanceof mongoose.Types.ObjectId) {
      ret.id = ret._id.toString();
      ret._id = ret.id;
    }
    if (ret.mediaId instanceof mongoose.Types.ObjectId) {
      ret.mediaId = ret.mediaId.toString();
    }
    if (ret.mediaDesktopId instanceof mongoose.Types.ObjectId) {
      ret.mediaDesktopId = ret.mediaDesktopId.toString();
    }
    if (ret.mediaMobileId instanceof mongoose.Types.ObjectId) {
      ret.mediaMobileId = ret.mediaMobileId.toString();
    }
  },
});

type SlideSchema = InferSchemaType<typeof slideSchema>;

export type SlideDocument = SlideSchema & {
  _id: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

export type SlideLean = Omit<
  SlideDocument,
  '_id' | 'mediaId' | 'mediaDesktopId' | 'mediaMobileId'
> & {
  id: string;
  mediaId?: string;
  mediaDesktopId?: string;
  mediaMobileId?: string;
};

export const SlideModel =
  (mongoose.models.Slide as mongoose.Model<SlideDocument>) ||
  mongoose.model<SlideDocument>('Slide', slideSchema, COLLECTION);
