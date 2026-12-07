import mongoose from 'mongoose';
import sharp from 'sharp';
import { connectMongoose } from '@/lib/mongoose';
import { SlideModel } from '@/models/content/Slide';
import MediaModel from '@/models/media/Media';
import { SLIDE_PLACEMENTS, isSlidePlacement } from '@/content/slide-placements';

type Finding = {
  slideId: string;
  placement: string;
  viewport: 'desktop' | 'mobile';
  mediaId: string;
  status: 'compatible' | 'incompatible' | 'unknown' | 'missing';
  actual?: { width?: number; height?: number; format?: string; bytes?: number };
  expected?: { width: number; height: number; ratio: number };
  reason?: string;
};

async function readGridFile(id: mongoose.Types.ObjectId) {
  const db = mongoose.connection.db;
  if (!db) throw new Error('database_not_connected');
  const file = await db.collection('fs.files').findOne({ _id: id });
  if (!file) return null;
  const metadata = file.metadata as Record<string, unknown> | undefined;
  return {
    bytes: Number(file.length ?? 0),
    width: Number(metadata?.width ?? 0) || undefined,
    height: Number(metadata?.height ?? 0) || undefined,
    format:
      typeof file.contentType === 'string' ? file.contentType.replace('image/', '') : undefined,
  };
}

async function main() {
  await connectMongoose();
  const slides = await SlideModel.find({ active: true })
    .select('_id placement mediaId mediaDesktopId mediaMobileId')
    .lean();
  const findings: Finding[] = [];
  for (const slide of slides) {
    const placement = isSlidePlacement(slide.placement) ? slide.placement : 'home-hero';
    const contract = SLIDE_PLACEMENTS[placement];
    for (const viewport of ['desktop', 'mobile'] as const) {
      const rawId =
        viewport === 'desktop'
          ? (slide.mediaDesktopId ?? slide.mediaId)
          : (slide.mediaMobileId ?? slide.mediaId);
      if (!rawId) {
        findings.push({
          slideId: String(slide._id),
          placement,
          viewport,
          mediaId: '',
          status: 'missing',
          reason: 'no_media_reference',
        });
        continue;
      }
      const media = await MediaModel.findById(rawId).select('originalId metadata').lean();
      if (!media) {
        findings.push({
          slideId: String(slide._id),
          placement,
          viewport,
          mediaId: String(rawId),
          status: 'missing',
          reason: 'media_document_missing',
        });
        continue;
      }
      const expectedSize = viewport === 'desktop' ? contract.desktopSize : contract.mobileSize;
      const actual = media.metadata
        ? {
            width:
              Number(
                viewport === 'desktop' ? media.metadata.originalWidth : media.metadata.mobileWidth,
              ) || undefined,
            height:
              Number(
                viewport === 'desktop'
                  ? media.metadata.originalHeight
                  : media.metadata.mobileHeight,
              ) || undefined,
            format:
              String(
                viewport === 'desktop'
                  ? media.metadata.originalFormat
                  : media.metadata.mobileFormat || '',
              ) || undefined,
            bytes:
              Number(
                viewport === 'desktop' ? media.metadata.originalBytes : media.metadata.mobileBytes,
              ) || undefined,
          }
        : await readGridFile(media.originalId);
      const ratio = actual?.width && actual.height ? actual.width / actual.height : undefined;
      const expectedRatio = expectedSize[0] / expectedSize[1];
      const compatible = Boolean(
        actual?.width &&
        actual.height &&
        ratio &&
        Math.abs(ratio - expectedRatio) / expectedRatio <= 0.03,
      );
      findings.push({
        slideId: String(slide._id),
        placement,
        viewport,
        mediaId: String(rawId),
        status: compatible
          ? 'compatible'
          : actual?.width && actual.height
            ? 'incompatible'
            : 'unknown',
        actual: actual ?? undefined,
        expected: { width: expectedSize[0], height: expectedSize[1], ratio: expectedRatio },
        reason: compatible
          ? undefined
          : actual?.width && actual.height
            ? 'ratio_outside_3_percent'
            : 'dimensions_unavailable',
      });
    }
  }
  const summary = findings.reduce<Record<string, number>>((acc, item) => {
    acc[item.status] = (acc[item.status] ?? 0) + 1;
    return acc;
  }, {});
  console.log(
    JSON.stringify({ readOnly: true, slides: slides.length, summary, findings }, null, 2),
  );
  await mongoose.disconnect();
}

main().catch(async (error) => {
  console.error(error instanceof Error ? error.message : error);
  await mongoose.disconnect().catch(() => undefined);
  process.exitCode = 1;
});
