import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import { requirePermission } from '@/lib/auth';
import { jsonError } from '@/lib/http';
import { describeImageWithOllama } from '@/services/ai/ollamaVision';

export const runtime = 'nodejs';

const requestSchema = z.object({
  imageBase64: z.string().min(1),
  mediaType: z.enum(['image/png', 'image/jpeg', 'image/webp']),
  prompt: z.string().trim().max(1000).optional(),
  model: z.string().trim().max(80).optional(),
});

export async function POST(req: NextRequest) {
  try {
    await requirePermission(req, 'products:read');
    const body = requestSchema.parse(await req.json());
    const result = await describeImageWithOllama(body);
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'ورودی توصیف تصویر معتبر نیست.', issues: error.issues },
        { status: 422 },
      );
    }
    return jsonError(500, error instanceof Error ? error.message : 'خطا در توصیف تصویر با Ollama.');
  }
}
