import { readFile } from 'node:fs/promises';
import path from 'node:path';

import sharp from 'sharp';
import { NextResponse } from 'next/server';

import MediaModel from '@/business/model-access/media/Media';
import { getBucket } from '@/lib/gridfs';
import { connectMongoose } from '@/lib/mongoose';
import { getSiteInfo } from '@/services/settings/settingsService';

export const runtime = 'nodejs';

const ICON_SIZE = 512;

async function streamToBuffer(stream: NodeJS.ReadableStream): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of stream as AsyncIterable<Buffer | Uint8Array | string>) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}

async function loadConfiguredLogo(): Promise<Buffer | null> {
  try {
    await connectMongoose();
    const siteInfo = await getSiteInfo();
    const logo = siteInfo?.logo;
    const mediaId = logo?.originalId ?? logo?.mobileId ?? logo?.thumbId;
    if (!mediaId) return null;

    const media = await MediaModel.findById(mediaId).lean();
    if (!media?.originalId) return null;
    return streamToBuffer(getBucket().openDownloadStream(media.originalId));
  } catch {
    return null;
  }
}

async function loadFallbackIcon(): Promise<Buffer> {
  return readFile(path.join(process.cwd(), 'public', 'category.png'));
}

export async function GET(): Promise<NextResponse> {
  const source = (await loadConfiguredLogo()) ?? (await loadFallbackIcon());
  const png = await sharp(source)
    .resize(ICON_SIZE, ICON_SIZE, {
      fit: 'contain',
      background: { r: 255, g: 255, b: 255, alpha: 0 },
    })
    .png()
    .toBuffer();

  return new NextResponse(new Uint8Array(png), {
    headers: {
      'Content-Type': 'image/png',
      'Cache-Control': 'public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400',
      'Content-Length': String(png.byteLength),
    },
  });
}
