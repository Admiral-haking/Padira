import { Readable } from 'node:stream';
import mongoose, { Types } from 'mongoose';
import sharp, { type Sharp } from 'sharp';
import { ALLOWED_IMAGE_MIME_SET } from '@/lib/media-constants';

// Use Mongoose's bundled MongoDB types. Importing these from the top-level
// `mongodb` package creates incompatible duplicate types when Mongoose resolves
// a different nested MongoDB version.
type GridFSBucket = mongoose.mongo.GridFSBucket;
type GridFSBucketReadStream = mongoose.mongo.GridFSBucketReadStream;

const GRIDFS_BUCKET_NAME = 'fs';

export const IMAGE_VARIANT_LIMITS = {
  original: 3840,
  mobile: 1280,
  thumb: 320,
} as const;

const globalWithBucket = globalThis as typeof globalThis & {
  __gridfsBucket?: GridFSBucket;
};

function ensureBucket(): GridFSBucket {
  const db = mongoose.connection.db;
  if (!db) {
    throw new Error('Mongoose connection is not ready');
  }

  if (!globalWithBucket.__gridfsBucket) {
    globalWithBucket.__gridfsBucket = new mongoose.mongo.GridFSBucket(db, {
      bucketName: GRIDFS_BUCKET_NAME,
    });
  }

  return globalWithBucket.__gridfsBucket;
}

/**
 * Returns the singleton GridFS bucket instance.
 */
export function getBucket(): GridFSBucket {
  return ensureBucket();
}

/**
 * Opens a readable stream for a GridFS file.
 */
export function openDownloadStreamById(id: Types.ObjectId): GridFSBucketReadStream {
  const bucket = ensureBucket();
  return bucket.openDownloadStream(id);
}

export async function uploadBufferToGridFS(
  buffer: Buffer,
  filename: string,
  contentType: string,
  metadata?: Record<string, unknown>,
): Promise<Types.ObjectId> {
  const uploadStream = ensureBucket().openUploadStream(filename, { contentType, metadata });
  return new Promise<Types.ObjectId>((resolve, reject) => {
    Readable.from(buffer)
      .pipe(uploadStream)
      .on('error', reject)
      .on('finish', () => resolve(uploadStream.id as Types.ObjectId));
  });
}

function encodeInSourceFormat(pipeline: Sharp, contentType: string): Sharp {
  switch (contentType) {
    case 'image/png':
      // Palette quantization is lossy for product artwork; compression alone
      // keeps PNG pixels lossless.
      return pipeline.png({ compressionLevel: 9 });
    case 'image/webp':
      return pipeline.webp({ quality: 92 });
    case 'image/avif':
      return pipeline.avif({ quality: 80 });
    default:
      return pipeline.jpeg({ quality: 92, mozjpeg: true });
  }
}

export async function saveImageVariants(
  fileBuffer: Buffer,
  originalName: string,
  contentType: string,
  scope: string,
  ownerUserId?: Types.ObjectId,
) {
  if (!ALLOWED_IMAGE_MIME_SET.has(contentType)) throw new Error('Unsupported image MIME type');
  const groupId = new Types.ObjectId();
  const ownerIdMeta = ownerUserId ? { ownerUserId } : undefined;
  const sourceImage = sharp(fileBuffer).rotate();
  const sourceMeta = await sourceImage.metadata();
  const normalizedOriginal = await encodeInSourceFormat(
    sourceImage.clone().resize({
      width: IMAGE_VARIANT_LIMITS.original,
      height: IMAGE_VARIANT_LIMITS.original,
      fit: 'inside',
      withoutEnlargement: true,
    }),
    contentType,
  ).toBuffer();
  const originalId = await uploadBufferToGridFS(normalizedOriginal, originalName, contentType, {
    kind: 'original',
    groupId,
    scope,
    mediaKind: 'image',
    ...ownerIdMeta,
  });
  const mobileBuffer = await sourceImage
    .clone()
    .resize({ width: IMAGE_VARIANT_LIMITS.mobile, withoutEnlargement: true })
    .webp({ quality: 88 })
    .toBuffer();
  const thumbBuffer = await sourceImage
    .clone()
    .resize({
      width: IMAGE_VARIANT_LIMITS.thumb,
      height: IMAGE_VARIANT_LIMITS.thumb,
      fit: 'cover',
      position: 'center',
    })
    .webp({ quality: 82 })
    .toBuffer();
  const mobileId = await uploadBufferToGridFS(
    mobileBuffer,
    `${groupId}-mobile.webp`,
    'image/webp',
    { kind: 'mobile', groupId, scope, mediaKind: 'image', ...ownerIdMeta },
  );
  const thumbId = await uploadBufferToGridFS(thumbBuffer, `${groupId}-thumb.webp`, 'image/webp', {
    kind: 'thumb',
    groupId,
    scope,
    mediaKind: 'image',
    ...ownerIdMeta,
  });
  const [originalMeta, mobileMeta, thumbMeta] = await Promise.all([
    sharp(normalizedOriginal).metadata(),
    sharp(mobileBuffer).metadata(),
    sharp(thumbBuffer).metadata(),
  ]);
  const imageMetadata = {
    sourceWidth: sourceMeta.width,
    sourceHeight: sourceMeta.height,
    sourceBytes: fileBuffer.byteLength,
    sourceFormat: sourceMeta.format,
    sourceRatio:
      sourceMeta.width && sourceMeta.height ? sourceMeta.width / sourceMeta.height : undefined,
    originalWidth: originalMeta.width,
    originalHeight: originalMeta.height,
    originalBytes: normalizedOriginal.byteLength,
    originalFormat: originalMeta.format,
    originalRatio:
      originalMeta.width && originalMeta.height
        ? originalMeta.width / originalMeta.height
        : undefined,
    mobileWidth: mobileMeta.width,
    mobileHeight: mobileMeta.height,
    mobileBytes: mobileBuffer.byteLength,
    mobileFormat: mobileMeta.format,
    mobileRatio:
      mobileMeta.width && mobileMeta.height ? mobileMeta.width / mobileMeta.height : undefined,
    thumbWidth: thumbMeta.width,
    thumbHeight: thumbMeta.height,
    thumbBytes: thumbBuffer.byteLength,
    thumbFormat: thumbMeta.format,
    thumbRatio:
      thumbMeta.width && thumbMeta.height ? thumbMeta.width / thumbMeta.height : undefined,
  };
  return { groupId, originalId, mobileId, thumbId, metadata: imageMetadata };
}
