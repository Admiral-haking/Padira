import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import { POST as revertOne } from '../route';

export const runtime = 'nodejs';

const inputSchema = z.object({
  movementIds: z.array(z.string().trim().min(1)).min(1).max(100),
});

export async function POST(req: NextRequest) {
  const parsed = inputSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'فهرست حرکات موجودی معتبر نیست.', issues: parsed.error.issues },
      { status: 422 },
    );
  }
  const results = [] as Array<{ movementId: string; ok: boolean; data?: unknown; error?: unknown }>;
  for (const movementId of parsed.data.movementIds) {
    const response = await revertOne(
      new NextRequest(req.url, {
        method: 'POST',
        headers: req.headers,
        body: JSON.stringify({ movementId }),
      }),
    );
    const body = await response.json().catch(() => undefined);
    if (response.ok) results.push({ movementId, ok: true, data: body?.data });
    else results.push({ movementId, ok: false, error: body });
  }
  const failed = results.filter((result) => !result.ok).length;
  return NextResponse.json(
    {
      ok: failed === 0,
      total: results.length,
      succeeded: results.length - failed,
      failed,
      results,
    },
    { status: failed ? 207 : 200 },
  );
}
