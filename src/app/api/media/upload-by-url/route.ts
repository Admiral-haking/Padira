import { axiosRequest } from '@/utils/axios-request';
import { NextRequest, NextResponse } from 'next/server';
import { Types } from 'mongoose';
import { connectMongoose } from '@/lib/mongoose';
import { jsonError } from '@/lib/http';
import { mediaScopeSchema } from '@/lib/schemas';
import { getAuth, requirePermission } from '@/lib/auth';
import { processMediaBuffer } from '@/services/media/media-processing';
import { logAuditLater, requestContext } from '@/observability/audit-log';

// Keep this aligned with product-creation uploads so a high-resolution source
// is not silently rejected by the media proxy before it reaches GridFS.
const MAX_DOWNLOAD_BYTES = 50 * 1024 * 1024;
const DOWNLOAD_TIMEOUT_MS = 30000;
const DOWNLOAD_RETRIES = 1;

export const runtime = 'nodejs';

/**
 * Fetch the source image with a generous timeout and one retry. Marketplace /
 * CDN image hosts are often slow or briefly unreachable from the server, so a
 * single 15s attempt aborted constantly ("This operation was aborted"). Retrying
 * once on a timeout/network error recovers most of those.
 */
async function fetchImageWithRetry(url: string): Promise<Response> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= DOWNLOAD_RETRIES; attempt += 1) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), DOWNLOAD_TIMEOUT_MS);
    try {
      const response = await axiosRequest(url, {
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          Accept: 'image/webp,image/avif,image/jpeg,image/png,*/*',
        },
      });
      return response;
    } catch (err) {
      lastError = err;
      if (attempt < DOWNLOAD_RETRIES) {
        await new Promise((r) => setTimeout(r, 800));
      }
    } finally {
      clearTimeout(timeoutId);
    }
  }
  throw lastError;
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  await connectMongoose();
  await requirePermission(req, 'media:write');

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

  const imageUrl = formData.get('url');
  const imageUrlStr = typeof imageUrl === 'string' ? imageUrl.trim() : '';

  if (!imageUrlStr) {
    return jsonError(400, 'Image URL is required');
  }

  try {
    new URL(imageUrlStr);
  } catch {
    return jsonError(400, 'Invalid URL format');
  }

  try {
    const response = await fetchImageWithRetry(imageUrlStr);

    if (!response.ok) {
      return jsonError(400, `Failed to download image: HTTP ${response.status}`);
    }

    const arrayBuffer = await response.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    if (buffer.length === 0) {
      return jsonError(400, 'Downloaded image is empty');
    }

    if (buffer.length > MAX_DOWNLOAD_BYTES) {
      return jsonError(413, 'Downloaded image exceeds size limit');
    }

    const contentType = (response.headers.get('content-type') || 'image/jpeg')
      .split(';')[0]
      .trim()
      .toLowerCase();

    const urlObj = new URL(imageUrlStr);
    let filename = urlObj.pathname.split('/').pop() || 'downloaded-image';
    if (!filename.includes('.')) filename = `${filename}.jpg`;
    filename = filename.replace(/[^a-zA-Z0-9._-]/g, '_');

    const mediaResponse = await processMediaBuffer({
      buffer,
      filename,
      mime: contentType,
      scope,
      ownerUserId,
    });
    const mediaRecord = mediaResponse;
    logAuditLater({
      action: 'create',
      entity: 'media',
      entityId: mediaRecord?._id ? String(mediaRecord._id) : undefined,
      entityLabel: filename,
      summary: `آپلود رسانه از URL ${filename}`,
      actor: {
        id: auth?.sub,
        phone: auth?.phone,
        roles: auth?.roles,
      },
      severity: scope === 'avatar' ? 'low' : 'medium',
      metadata: {
        scope,
        contentType,
        size: buffer.byteLength,
        sourceHost: new URL(imageUrlStr).host,
      },
      ...requestContext(req),
    });

    return NextResponse.json({ media: mediaResponse });
  } catch (err: any) {
    // A timed-out/aborted source download is an expected transient condition
    // (slow CDN), not a system error — log it at warn so it doesn't look like a
    // failure of ours.
    if (err?.name === 'AbortError') {
      console.warn('Upload by URL: source download timed out', imageUrlStr);
      return jsonError(408, 'Download timed out');
    }
    console.error('Upload by URL failed', err?.message || err);
    if (err instanceof Error) {
      return jsonError(400, err.message);
    }
    return jsonError(500, 'Unexpected error while processing upload');
  }
}
