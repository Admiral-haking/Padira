import { Types } from 'mongoose';
import { revalidatePath, revalidateTag, TAGS } from '@/lib/cache';
import { SlideModel, type SlideDocument } from '@/models/content/Slide';
import { currentSiteKey, scopedSiteRecord } from '@/services/settings/siteScope';
import {
  DEFAULT_SLIDE_DEVICE,
  DEFAULT_SLIDE_PLACEMENT,
  isSlideDevice,
  isSlidePlacement,
  type SlideDevice,
  type SlidePlacement,
} from '@/content/slide-placements';

export type SlideDTO = {
  id: string;
  placement: SlidePlacement;
  device: SlideDevice;
  mediaId: string;
  mediaDesktopId: string;
  mediaMobileId: string;
  href: string;
  position: number;
  active: boolean;
  createdAt: string;
  updatedAt: string;
};

type SlideSource = {
  _id: Types.ObjectId | string;
  placement?: string | null;
  device?: string | null;
  mediaId?: Types.ObjectId | string | null;
  mediaDesktopId?: Types.ObjectId | string | null;
  mediaMobileId?: Types.ObjectId | string | null;
  href: string;
  position?: number | null;
  active?: boolean | null;
  createdAt: Date | string;
  updatedAt: Date | string;
};

function toStringObjectId(value: Types.ObjectId | string | null | undefined): string | null {
  if (!value) return null;
  return typeof value === 'string' ? value : value.toString();
}

function mapSlide(doc: SlideSource): SlideDTO {
  const id = typeof doc._id === 'string' ? doc._id : doc._id.toString();
  // Documents created before placements existed have no value here, so they fall
  // back to the hero — which is the only slot that existed at the time.
  const placement = isSlidePlacement(doc.placement) ? doc.placement : DEFAULT_SLIDE_PLACEMENT;
  const device = isSlideDevice(doc.device) ? doc.device : DEFAULT_SLIDE_DEVICE;
  const legacyMediaId = toStringObjectId(doc.mediaId);
  const rawDesktopId = toStringObjectId(doc.mediaDesktopId);
  const rawMobileId = toStringObjectId(doc.mediaMobileId);
  // Only genuinely legacy documents use the single image as a fallback. New
  // documents keep desktop/mobile empty independently instead of copying one
  // upload into both device slots.
  const hasDeviceArtwork = Boolean(rawDesktopId || rawMobileId);
  const mediaDesktopId = rawDesktopId ?? (!hasDeviceArtwork ? (legacyMediaId ?? '') : '');
  const mediaMobileId = rawMobileId ?? (!hasDeviceArtwork ? (legacyMediaId ?? '') : '');
  const mediaId = legacyMediaId ?? mediaDesktopId ?? mediaMobileId;

  const createdAt =
    doc.createdAt instanceof Date
      ? doc.createdAt.toISOString()
      : new Date(doc.createdAt).toISOString();
  const updatedAt =
    doc.updatedAt instanceof Date
      ? doc.updatedAt.toISOString()
      : new Date(doc.updatedAt).toISOString();

  return {
    id,
    placement,
    device,
    mediaId,
    mediaDesktopId,
    mediaMobileId,
    href: doc.href,
    position: typeof doc.position === 'number' ? doc.position : 0,
    // Mirrors the loader's `active: { $ne: false }`: documents written before
    // the field existed have no key at all and must still count as active.
    active: doc.active !== false,
    createdAt,
    updatedAt,
  };
}

export type SlideWriteInput = {
  placement?: SlidePlacement;
  device?: SlideDevice;
  mediaDesktopId?: string;
  mediaMobileId?: string;
  href: string;
  position?: number;
  active?: boolean;
};

/**
 * Turns a write payload into the fields the document stores.
 *
 * Desktop and mobile artwork stay independent. The legacy `mediaId` points at
 * the slide's available artwork only for readers that have not migrated yet.
 */
function toSlideFields(input: SlideWriteInput) {
  const desktopId = input.mediaDesktopId;
  const mobileId = input.mediaMobileId;
  if (!desktopId && !mobileId) {
    throw new Error('Slide requires at least one image');
  }
  const desktopObjectId = desktopId ? new Types.ObjectId(desktopId) : undefined;
  const mobileObjectId = mobileId ? new Types.ObjectId(mobileId) : undefined;

  return {
    placement: input.placement ?? DEFAULT_SLIDE_PLACEMENT,
    device: input.device ?? DEFAULT_SLIDE_DEVICE,
    mediaId: desktopObjectId ?? mobileObjectId,
    mediaDesktopId: desktopObjectId,
    mediaMobileId: mobileObjectId,
    href: input.href.trim(),
    position: typeof input.position === 'number' ? input.position : 0,
    active: input.active !== false,
  };
}

/** Both write paths revalidate the same way; the hero reads from `TAGS.SLIDES`. */
async function revalidateSlides() {
  await revalidateTag(TAGS.SLIDES);
  await revalidatePath('/');
}

export async function createSlide(input: SlideWriteInput): Promise<SlideDTO> {
  const doc = await SlideModel.create({ siteKey: currentSiteKey(), ...toSlideFields(input) });
  await revalidateSlides();
  return mapSlide(doc.toObject() as SlideDocument);
}

/**
 * Full replacement rather than a patch — see `slideUpdateSchema` for why.
 * Returns `null` when the id matches nothing, so the route can answer 404.
 */
export async function updateSlide(id: string, input: SlideWriteInput): Promise<SlideDTO | null> {
  const fields = toSlideFields(input);
  const unset: Record<string, 1> = {};
  if (!fields.mediaDesktopId) unset.mediaDesktopId = 1;
  if (!fields.mediaMobileId) unset.mediaMobileId = 1;
  const doc = await SlideModel.findOneAndUpdate(
    scopedSiteRecord({ _id: id }),
    { $set: fields, $unset: unset },
    {
      new: true,
      runValidators: true,
    },
  ).lean<SlideDocument>();
  if (!doc) {
    return null;
  }

  await revalidateSlides();
  return mapSlide(doc);
}

export async function listSlides(options?: {
  limit?: number;
  placement?: SlidePlacement;
  activeOnly?: boolean;
}): Promise<SlideDTO[]> {
  // Grouped by slot and then in the order the storefront will actually render
  // them, so the admin table reads as the running order rather than as an
  // upload log. Matches `loadSlides`' `{ position: 1, createdAt: -1 }`.
  const filter: Record<string, unknown> = {};
  if (options?.placement === DEFAULT_SLIDE_PLACEMENT) {
    filter.$or = [
      { placement: DEFAULT_SLIDE_PLACEMENT },
      { placement: { $exists: false } },
      { placement: null },
      { placement: '' },
    ];
  } else if (options?.placement) {
    filter.placement = options.placement;
  }
  if (options?.activeOnly) filter.active = { $ne: false };
  const query = SlideModel.find(scopedSiteRecord(filter)).sort({
    placement: 1,
    position: 1,
    createdAt: -1,
  });
  if (options?.limit && options.limit > 0) {
    query.limit(options.limit);
  }
  const slides = await query.lean<SlideDocument[]>();

  return slides.map((slide) =>
    mapSlide({
      _id: slide._id,
      placement: slide.placement,
      device: slide.device,
      mediaId: slide.mediaId,
      mediaDesktopId: slide.mediaDesktopId,
      mediaMobileId: slide.mediaMobileId,
      href: slide.href,
      position: slide.position,
      active: slide.active,
      createdAt: slide.createdAt,
      updatedAt: slide.updatedAt,
    }),
  );
}

export async function deleteSlide(id: string): Promise<boolean> {
  const deleted = await SlideModel.findOneAndDelete(scopedSiteRecord({ _id: id })).lean();
  if (!deleted) {
    return false;
  }

  await revalidateSlides();
  return true;
}
