import { File as NodeFile } from 'node:buffer';
import { Types } from 'mongoose';
import { processMediaBuffer } from '@/services/media/media-processing';

/**
 * AI cover-image generation for SEO landing pages and content.
 *
 * Text content runs on the configurable provider (DeepSeek/OpenAI), but image
 * generation always uses OpenAI's image model — the same path the smart-popup
 * and product image routes already use (gpt-image-1-mini → GridFS → Media doc).
 *
 * Best-effort by design: every caller treats a null result as "no image", so a
 * missing OPENAI_API_KEY or a transient API error never blocks the autonomous
 * SEO engine from publishing the page.
 */

const IMAGE_MODEL = process.env.SEO_IMAGE_MODEL || 'gpt-image-1-mini';

async function getOpenAIClient() {
  const globals = globalThis as typeof globalThis & { File?: typeof File };
  globals.File ??= NodeFile as unknown as typeof File;
  const { default: OpenAI } = await import('openai');
  return new OpenAI({
    timeout: 1e3 * 60 * 10,
    baseURL: 'https://api.openai.com/v1',
    apiKey: process.env.OPENAI_API_KEY,
  });
}

export type GeneratedSeoImage = {
  mediaId: string;
  imageUrl: string;
};

/**
 * Generate a landing/cover image from a Persian prompt and persist it to media.
 * Returns null (never throws) when generation is unavailable or fails, so the
 * SEO engine keeps publishing text-only pages without an image.
 */
export async function generateSeoCoverImage(
  prompt: string,
  options: { filename?: string; ownerUserId?: string } = {},
): Promise<GeneratedSeoImage | null> {
  const clean = prompt.trim();
  if (!clean || !process.env.OPENAI_API_KEY) return null;

  try {
    const openai = await getOpenAIClient();
    const result = await openai.images.generate({
      model: IMAGE_MODEL,
      // Steer the model toward a clean, on-brand, e-commerce cover with no text,
      // since baked-in AI text renders badly and is rarely correct in Persian.
      prompt: `${clean}\n\nسبک: تصویر تبلیغاتی تمیز و مدرن فروشگاه اینترنتی، نورپردازی حرفه‌ای، بدون هیچ متن یا نوشته‌ای روی تصویر.`,
      size: '1024x1024',
      quality: 'medium',
    });

    const b64 = result.data?.[0]?.b64_json;
    if (!b64) return null;

    const buffer = Buffer.from(b64, 'base64');
    const filename = (options.filename || 'seo-landing').replace(/[^a-z0-9-_]/gi, '-') + '.png';
    const ownerUserId =
      options.ownerUserId && Types.ObjectId.isValid(options.ownerUserId)
        ? new Types.ObjectId(options.ownerUserId)
        : undefined;

    const media = await processMediaBuffer({
      buffer,
      filename,
      mime: 'image/png',
      scope: 'gallery',
      ownerUserId,
    });
    const value = media as unknown as {
      _id?: unknown;
      id?: unknown;
      originalId?: unknown;
      mobileId?: unknown;
      thumbId?: unknown;
    };
    const imageId = value.mobileId ?? value.thumbId ?? value.originalId;
    const mediaId = value.id ?? value._id;
    if (!mediaId || !imageId) return null;

    return { mediaId: String(mediaId), imageUrl: `/api/media/${String(imageId)}` };
  } catch (error) {
    // Best-effort: log and let the caller publish without an image.
    console.error('[seo] cover image generation failed', error);
    return null;
  }
}
