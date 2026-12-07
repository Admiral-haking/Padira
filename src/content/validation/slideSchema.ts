import { z } from 'zod';
import { zObjectIdString } from '@/lib/z';
import {
  DEFAULT_SLIDE_DEVICE,
  DEFAULT_SLIDE_PLACEMENT,
  SLIDE_DEVICE_KEYS,
  SLIDE_PLACEMENT_KEYS,
  type SlideDevice,
  type SlidePlacement,
} from '@/content/slide-placements';

function isValidHref(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) return true;
  return /^https?:\/\//i.test(trimmed);
}

const optionalMediaId = z.preprocess((value) => {
  if (value === null || typeof value === 'undefined') return undefined;
  const normalized = String(value).trim();
  return normalized.length > 0 ? normalized : undefined;
}, zObjectIdString.optional());

const slideShape = z.object({
  // Defaulted rather than required so older clients (and any existing callers of
  // this API) keep creating hero slides instead of failing validation.
  placement: z
    .enum(SLIDE_PLACEMENT_KEYS as [SlidePlacement, ...SlidePlacement[]])
    .default(DEFAULT_SLIDE_PLACEMENT),
  device: z
    .enum(SLIDE_DEVICE_KEYS as [SlideDevice, ...SlideDevice[]])
    .default(DEFAULT_SLIDE_DEVICE),
  // Neither file is required at the field level any more: which one is
  // mandatory depends on `device`, so the rule lives in the refinement below.
  // A mobile-only slide has no desktop artwork by design.
  mediaDesktopId: optionalMediaId,
  mediaMobileId: optionalMediaId,
  href: z
    .string()
    .trim()
    .min(1, 'لینک الزامی است')
    .refine(isValidHref, { message: 'لینک باید با / شروع شود یا آدرس کامل باشد' }),
  // Lower sorts first, matching the loader's `{ position: 1, createdAt: -1 }`.
  // Defaulted so every existing caller — and every document written before the
  // field was editable — keeps landing at the top of its slot.
  position: z.coerce
    .number()
    .int('ترتیب باید عدد صحیح باشد')
    .min(0, 'ترتیب نمی‌تواند منفی باشد')
    .max(9999, 'ترتیب بیش از حد بزرگ است')
    .default(0),
  // Retires a campaign without deleting its artwork. The loader filters on
  // `active: { $ne: false }`, so `true` is the safe default.
  active: z.boolean().default(true),
});

/** Whichever artwork the chosen `device` cannot do without must be present. */
function requireArtworkForDevice(value: z.infer<typeof slideShape>, ctx: z.RefinementCtx): void {
  if (value.device === 'mobile') {
    if (!value.mediaMobileId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['mediaMobileId'],
        message: 'برای اسلاید «فقط موبایل» تصویر موبایل الزامی است',
      });
    }
    return;
  }
  if (!value.mediaDesktopId) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['mediaDesktopId'],
      message: 'تصویر دسکتاپ الزامی است',
    });
  }
  if (value.device === 'both' && !value.mediaMobileId) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['mediaMobileId'],
      message: 'برای نمایش در هر دو دستگاه، تصویر موبایل جداگانه الزامی است',
    });
  }
}

export const slideCreateSchema = slideShape.superRefine(requireArtworkForDevice);

/**
 * Editing replaces the whole slide rather than patching fields.
 *
 * The artwork requirement depends on `device`, and `device` is itself editable —
 * a partial update could switch a slide to `desktop` in one request while its
 * desktop artwork stayed absent from the payload, and nothing would catch it.
 * Sending the complete object keeps one rule for both routes.
 */
export const slideUpdateSchema = slideShape.superRefine(requireArtworkForDevice);

export type SlideCreateInput = z.infer<typeof slideCreateSchema>;
export type SlideUpdateInput = z.infer<typeof slideUpdateSchema>;
