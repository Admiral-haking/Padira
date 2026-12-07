import { NextRequest, NextResponse } from 'next/server';
import { Types } from 'mongoose';
import { connectMongoose } from '@/lib/mongoose';
import { jsonError } from '@/lib/http';
import { mediaScopeSchema } from '@/lib/schemas';
import { getAuth, HttpError, requirePermission } from '@/lib/auth';
import { logAuditLater, requestContext } from '@/observability/audit-log';
import { processMediaBuffer } from '@/services/media/media-processing';

const MAX_UPLOAD_MB = 50;
const MAX_UPLOAD_BYTES = MAX_UPLOAD_MB * 1024 * 1024;

export const runtime = 'nodejs';

type UploadLike = Blob & {
  name?: string;
  type?: string;
  size?: number;
};

function isUploadLike(value: unknown): value is UploadLike {
  return (
    typeof value === 'object' &&
    value !== null &&
    'arrayBuffer' in value &&
    typeof (value as { arrayBuffer?: unknown }).arrayBuffer === 'function'
  );
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  await connectMongoose();

  try {
    await requirePermission(req, 'media:write');
  } catch (err) {
    if (err instanceof HttpError) {
      return jsonError(err.status, err.message);
    }
    console.error('Failed to verify media upload permission', err);
    return jsonError(500, 'Failed to verify permissions');
  }

  const auth = getAuth(req);
  const ownerUserId =
    auth && Types.ObjectId.isValid(auth.sub) ? new Types.ObjectId(auth.sub) : undefined;

  const searchScope = req.nextUrl.searchParams.get('scope');
  const formData = await req.formData();
  const formScopeValue = formData.get('scope');
  const scopeInput = (
    searchScope ??
    (typeof formScopeValue === 'string' ? formScopeValue : undefined) ??
    'gallery'
  ).toString();
  const parsedScope = mediaScopeSchema.safeParse(scopeInput);
  if (!parsedScope.success) {
    return jsonError(400, 'Invalid media scope');
  }
  const scope = parsedScope.data;

  if (scope === 'avatar' && !ownerUserId) {
    return jsonError(401, 'Authentication required for avatar uploads');
  }

  const filePart = formData.get('file');
  if (!isUploadLike(filePart)) {
    return jsonError(400, 'File is required');
  }

  const fileName =
    typeof filePart.name === 'string' && filePart.name.trim() ? filePart.name : 'upload';
  const contentType =
    typeof filePart.type === 'string' && filePart.type ? filePart.type : 'application/octet-stream';
  const declaredSize = typeof filePart.size === 'number' ? filePart.size : 0;

  if (declaredSize === 0) {
    return jsonError(400, 'Uploaded file is empty');
  }

  if (declaredSize > MAX_UPLOAD_BYTES) {
    return jsonError(413, 'Uploaded file exceeds size limit (' + MAX_UPLOAD_MB + 'MB)');
  }

  const arrayBuffer = await filePart.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  if (buffer.byteLength === 0) {
    return jsonError(400, 'Uploaded file is empty');
  }

  if (buffer.byteLength > MAX_UPLOAD_BYTES) {
    return jsonError(413, 'Uploaded file exceeds size limit (' + MAX_UPLOAD_MB + 'MB)');
  }

  const isGlb = fileName.toLowerCase().endsWith('.glb') || contentType === 'model/gltf-binary';
  if (isGlb) {
    const glbMagic = buffer.length >= 4 ? buffer.toString('ascii', 0, 4) : '';
    if (glbMagic !== 'glTF') {
      return jsonError(400, 'Invalid GLB file');
    }
  }

  let mediaResponse: Record<string, unknown>;
  try {
    mediaResponse = await processMediaBuffer({
      buffer,
      filename: fileName,
      mime: contentType,
      scope,
      ownerUserId,
    });
  } catch (err) {
    console.error('Upload failed', err);
    if (err instanceof Error) {
      return jsonError(400, err.message);
    }
    return jsonError(500, 'Unexpected error while processing upload');
  }

  const mediaRecord = mediaResponse;
  logAuditLater({
    action: 'create',
    entity: 'media',
    entityId: mediaRecord?._id ? String(mediaRecord._id) : undefined,
    entityLabel: fileName,
    summary: `آپلود رسانه ${fileName}`,
    actor: {
      id: auth?.sub,
      phone: auth?.phone,
      roles: auth?.roles,
    },
    severity: scope === 'avatar' ? 'low' : 'medium',
    metadata: { scope, contentType, size: buffer.byteLength },
    ...requestContext(req),
  });

  return NextResponse.json({ media: mediaResponse });
}
