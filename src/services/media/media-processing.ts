import { Types } from 'mongoose';
import mongoose from 'mongoose';
import sharp from 'sharp';
import { connectMongoose } from '@/lib/mongoose';
import { ALLOWED_IMAGE_MIME_SET } from '@/lib/media-constants';
import { saveImageVariants, uploadBufferToGridFS } from '@/lib/gridfs';
import MediaModel from '@/models/media/Media';
import UserModel from '@/business/model-access/User';

const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;
const scopes = new Set(['avatar', 'attachment', 'gallery']);

export async function validateImageContentType(buffer: Buffer, mime: string) {
  const inspected = await sharp(buffer).metadata();
  const expectedFormat = mime === 'image/jpeg' ? 'jpeg' : mime.slice('image/'.length);
  if (!inspected.format || inspected.format !== expectedFormat) {
    throw new Error('image_content_type_mismatch');
  }
  return inspected;
}

export async function processMediaBuffer(input: {
  buffer: Buffer;
  filename: string;
  mime: string;
  scope: string;
  ownerUserId?: Types.ObjectId;
}) {
  const { buffer, filename, mime, scope, ownerUserId } = input;
  if (!scopes.has(scope)) throw new Error('invalid_media_scope');
  if (!buffer.length || buffer.length > MAX_UPLOAD_BYTES) throw new Error('invalid_media_size');
  const isGlb = filename.toLowerCase().endsWith('.glb') || mime === 'model/gltf-binary';
  if (isGlb && buffer.toString('ascii', 0, 4) !== 'glTF') throw new Error('invalid_glb_file');
  await connectMongoose();
  if (mime.startsWith('image/')) {
    if (!ALLOWED_IMAGE_MIME_SET.has(mime)) throw new Error('unsupported_image_mime');
    await validateImageContentType(buffer, mime);
    const variants = await saveImageVariants(buffer, filename, mime, scope, ownerUserId);
    const media = await MediaModel.create({
      groupId: variants.groupId,
      kind: 'image',
      scope,
      originalId: variants.originalId,
      mobileId: variants.mobileId,
      thumbId: variants.thumbId,
      filename,
      contentType: mime,
      metadata: variants.metadata,
      ownerUserId,
    });
    if (scope === 'avatar' && ownerUserId)
      await UserModel.findByIdAndUpdate(ownerUserId, { avatar: variants }).exec();
    return media.toJSON();
  }
  const groupId = new Types.ObjectId();
  const originalId = await uploadBufferToGridFS(buffer, filename, mime, {
    kind: 'original',
    scope,
    mediaKind: 'file',
    groupId,
    ownerUserId,
  });
  const media = await MediaModel.create({
    groupId,
    kind: 'file',
    scope,
    originalId,
    filename,
    contentType: mime,
    ownerUserId,
  });
  return media.toJSON();
}

export async function resizeMediaBuffer(
  id: string,
  type: 'original' | 'mobile' | 'thumb',
  width: number,
) {
  if (!Types.ObjectId.isValid(id) || !Number.isInteger(width) || width < 1 || width > 3840)
    return null;
  await connectMongoose();
  let fileId = new Types.ObjectId(id);
  const media = await MediaModel.findById(fileId).lean();
  if (media)
    fileId =
      type === 'original'
        ? media.originalId
        : type === 'mobile' && media.mobileId
          ? media.mobileId
          : type === 'thumb' && media.thumbId
            ? media.thumbId
            : media.originalId;
  const db = mongoose.connection.db;
  if (!db) throw new Error('gridfs_not_initialized');
  const file = await db.collection('fs.files').findOne({ _id: fileId });
  const contentType = String(file?.contentType || '');
  if (!file || !contentType.startsWith('image/') || contentType === 'image/svg+xml') return null;
  const chunks: Buffer[] = [];
  for await (const chunk of new mongoose.mongo.GridFSBucket(db, {
    bucketName: 'fs',
  }).openDownloadStream(fileId))
    chunks.push(Buffer.from(chunk));
  if (!chunks.length) return null;
  return {
    buffer: await sharp(Buffer.concat(chunks))
      .resize({ width, withoutEnlargement: true })
      .webp({ quality: 88, effort: 4 })
      .toBuffer(),
    contentType: 'image/webp',
  };
}
