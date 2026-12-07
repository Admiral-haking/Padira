import { NextRequest, NextResponse } from 'next/server';
import { Types } from 'mongoose';
import mongoose from 'mongoose';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { getBucket, openDownloadStreamById } from '@/lib/gridfs';
import { connectMongoose } from '@/lib/mongoose';
import { jsonError } from '@/lib/http';
import MediaModel from '@/business/model-access/media/Media';
import UserModel from '@/business/model-access/User';
import { getAuth, HttpError, requirePermission } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { logAuditLater, requestContext } from '@/observability/audit-log';
import { resizeMediaBuffer } from '@/services/media/media-processing';

function nodeStreamToReadable(stream: NodeJS.ReadableStream): ReadableStream<Uint8Array> {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      stream.on('data', (chunk) => controller.enqueue(new Uint8Array(chunk)));
      stream.on('end', () => controller.close());
      stream.on('error', (error) => controller.error(error));
    },
    cancel() {
      const destroy = (stream as NodeJS.ReadableStream & { destroy?: () => void }).destroy;
      if (typeof destroy === 'function') {
        destroy.call(stream);
      }
    },
  });
}

export const runtime = 'nodejs';

type RouteContext = { params: Promise<{ id: string }> };
let placeholderCache: Buffer | null = null;

function inferImageContentType(filename?: string, contentType?: string | null) {
  if (contentType && contentType.startsWith('image/')) return contentType;
  const lower = (filename || '').toLowerCase();
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.gif')) return 'image/gif';
  if (lower.endsWith('.svg')) return 'image/svg+xml';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  return 'image/jpeg';
}

function resolveContentType(filename?: string, contentType?: string | null) {
  if (contentType && contentType !== 'application/octet-stream') return contentType;
  const lower = (filename || '').toLowerCase();
  if (lower.endsWith('.glb')) return 'model/gltf-binary';
  if (lower.endsWith('.gltf')) return 'model/gltf+json';
  return contentType || 'application/octet-stream';
}

export async function GET(req: NextRequest, context: RouteContext): Promise<NextResponse> {
  const ID = (await context.params).id;
  const type = (await req.nextUrl.searchParams).get('type');

  const id = ID.includes('.') ? ID.split('.')[0] : ID;

  // A missing/invalid id (e.g. an un-set menu icon → /api/media/undefined) or a
  // deleted file should degrade to the placeholder image, not a JSON error — that
  // keeps <Image> from logging "isn't a valid image … received null" and shows a
  // graceful fallback.
  const placeholder = async () => {
    try {
      placeholderCache ??= await readFile(path.join(process.cwd(), 'public', 'placeholder.jpg'));
      const body = new Uint8Array(placeholderCache).buffer.slice(0);
      return new NextResponse(new Blob([body], { type: 'image/jpeg' }), {
        headers: {
          'Content-Type': 'image/jpeg',
          'Cache-Control': 'public, max-age=31536000, immutable',
        },
      });
    } catch {
      return new NextResponse(null, { status: 404 });
    }
  };

  if (!id || id === 'undefined' || id === 'null' || !Types.ObjectId.isValid(id)) {
    return placeholder();
  }

  await connectMongoose();

  const requestedId = new Types.ObjectId(id);
  const filesCollection = mongoose.connection.db?.collection('fs.files');
  if (!filesCollection) {
    return jsonError(500, 'GridFS is not initialized');
  }

  type GridFsFileDoc = { contentType?: string; filename?: string };
  const record = await MediaModel.findOne({ _id: requestedId });
  const candidates = record
    ? type === 'original'
      ? [record.originalId, record.mobileId, record.thumbId]
      : type === 'mobile'
        ? [record.mobileId, record.originalId, record.thumbId]
        : [record.thumbId, record.originalId, record.mobileId]
    : [requestedId];

  let fileId: Types.ObjectId | null = null;
  let fileDoc: GridFsFileDoc | null = null;
  for (const candidate of candidates) {
    if (!candidate) continue;
    const candidateDoc = (await filesCollection.findOne({
      _id: candidate,
    })) as GridFsFileDoc | null;
    if (!candidateDoc) continue;
    const candidateChunks = await mongoose.connection.db
      ?.collection('fs.chunks')
      .countDocuments({ files_id: candidate }, { limit: 1 });
    if (!candidateChunks) continue;
    fileId = candidate;
    fileDoc = candidateDoc;
    break;
  }
  if (!fileId || !fileDoc) return placeholder();

  // GridFS can be left in a half-broken state where fs.files metadata exists but
  // all fs.chunks rows were lost. Streaming such a file makes Next/Image log
  // "isn't a valid image ... received null". Detect that early and degrade to the
  // placeholder instead of serving a broken body.
  // Candidate selection above only accepts files with at least one chunk. If
  // metadata exists without chunks, the next healthy variant is used instead.

  const filename = fileDoc.filename ?? fileId.toString();

  // Optional on-the-fly downscale: ?w=<px>. Lets us serve a banner/thumbnail at
  // the size it's actually displayed instead of the full stored variant (e.g. a
  // 1280px mobile banner shown at ~412px). Output is WebP; cached immutably so
  // the resize cost is paid once per width and then served from cache/CDN.
  const widthParam = req.nextUrl.searchParams.get('w');
  const width = widthParam ? parseInt(widthParam, 10) : NaN;
  const resolvedContentType = resolveContentType(filename, fileDoc.contentType);
  const isImage = resolvedContentType.startsWith('image/');
  const isSvg = resolvedContentType === 'image/svg+xml';
  if (isImage && Number.isFinite(width) && width > 0 && width <= 3840 && !isSvg) {
    try {
      const resized = await resizeMediaBuffer(
        id,
        type === 'original' || type === 'mobile' ? type : 'thumb',
        width,
      );
      if (!resized) throw new Error('media_resize_not_found');
      return new NextResponse(new Uint8Array(resized.buffer), {
        headers: new Headers({
          'Content-Type': 'image/webp',
          'Cache-Control': 'public, max-age=31536000, immutable',
        }),
      });
    } catch {
      // On any resize failure fall through to streaming the original below.
    }
  }

  const downloadStream = openDownloadStreamById(fileId);
  const headers = new Headers({
    'Content-Type': isImage
      ? inferImageContentType(filename, fileDoc.contentType)
      : resolvedContentType,
    'Cache-Control': 'public, max-age=31536000, immutable',
  });

  if (req.nextUrl.searchParams.get('download')) {
    headers.set('Content-Disposition', `attachment; filename="${encodeURIComponent(filename)}"`);
  }

  const readable = nodeStreamToReadable(downloadStream);
  return new NextResponse(readable, {
    headers,
  });
}

export async function DELETE(req: NextRequest, context: RouteContext): Promise<NextResponse> {
  const { id } = await context.params;

  if (!Types.ObjectId.isValid(id)) {
    return jsonError(400, 'Invalid media identifier');
  }

  try {
    await requirePermission(req, 'media:write');
  } catch (err) {
    if (err instanceof HttpError) {
      return jsonError(err.status, err.message);
    }
    console.error('Failed to verify media delete permission', err);
    return jsonError(500, 'Failed to verify permissions');
  }

  await connectMongoose();

  const mediaId = new Types.ObjectId(id);
  const record = await MediaModel.findById(mediaId).exec();
  if (!record) {
    return jsonError(404, 'Media not found');
  }

  const bucket = getBucket();

  const fileIds = [record.originalId, record.mobileId, record.thumbId].filter(
    (value): value is Types.ObjectId => Boolean(value),
  );

  for (const fileId of fileIds) {
    try {
      await bucket.delete(fileId);
    } catch (err) {
      console.error('Failed to delete GridFS file', fileId.toString(), err);
    }
  }

  await MediaModel.deleteOne({ _id: record._id });

  if (record.scope === 'avatar' && record.ownerUserId) {
    await UserModel.updateOne(
      { _id: record.ownerUserId, 'avatar.groupId': record.groupId },
      { $unset: { avatar: 1 } },
    ).exec();
  }

  const auth = getAuth(req);
  logAuditLater({
    action: 'delete',
    entity: 'media',
    entityId: id,
    entityLabel: record.filename,
    summary: `حذف رسانه ${record.filename ?? id}`,
    actor: {
      id: auth?.sub,
      phone: auth?.phone,
      roles: auth?.roles,
    },
    metadata: { scope: record.scope, contentType: record.contentType },
    ...requestContext(req),
  });

  return NextResponse.json({ success: true });
}
