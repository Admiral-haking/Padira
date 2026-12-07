import { createHash } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';

import { getDgkOpenApiSpecSummary } from '@/services/digikala/open-api-spec';
import type { DgkOpenApiMethod } from '@/services/digikala/open-api';
import { requirePermission } from '@/lib/auth';
import { actorFromUser, logAuditLater, requestContext } from '@/observability/audit-log';
import { getAiProviderAsync } from '@/utils/ai-provider';
import { chatCompletionWithRetry } from '@/utils/ai-proxy';

export const runtime = 'nodejs';

const requestSchema = z.object({
  method: z.enum(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']),
  path: z.string().trim().min(1),
  title: z.string().trim().optional().default(''),
  adminText: z.string().trim().min(2),
  currentPathParams: z.record(z.string(), z.string()).optional().default({}),
  currentBodyFields: z.record(z.string(), z.string()).optional().default({}),
});

/**
 * Standing rules, kept in the system message so they form a stable (cacheable)
 * prefix across every operation instead of riding along with the per-request data.
 */
const SYSTEM_PROMPT = [
  'You fill a Digikala Seller Open API admin form from the official OpenAPI schema.',
  'Return ONLY valid JSON, no markdown.',
  'Convert the Persian/English admin request into pathParams and bodyFieldValues whose keys',
  'match the schema exactly. Use only keys the schema defines.',
  'Never invent an ID. If a required ID is absent from the request, leave it empty and add a',
  'Persian warning naming the exact missing field.',
  'All values are strings: booleans as "true"/"false", numbers as plain numeric strings,',
  'object/array fields as a JSON string rather than a nested value.',
  "Respect each field's enum when it has one, and keep values the admin already set unless the",
  'request asks to change them.',
  'Output shape: ' +
    JSON.stringify({
      pathParams: { example_id: '123' },
      bodyFieldValues: { field_key: 'value' },
      explanationFa: 'توضیح کوتاه فارسی',
      warningsFa: ['اگر چیزی کم است اینجا بنویس'],
    }),
].join('\n');

/**
 * Drop the placeholder noise the spec summary emits — `null` types/examples/enums
 * and empty descriptions — plus the fields already stated in the user message
 * (path, method, title) and `sourceUrl`, which the model has no use for.
 */
function compactSpec(spec: Awaited<ReturnType<typeof getDgkOpenApiSpecSummary>>) {
  const prune = <T extends Record<string, unknown>>(entry: T) =>
    Object.fromEntries(
      Object.entries(entry).filter(
        ([, value]) => value !== null && value !== '' && value !== false && value !== undefined,
      ),
    );

  return {
    ...(spec.description ? { description: spec.description } : {}),
    parameters: (spec.parameters ?? []).map(prune),
    body: prune({
      required: spec.body?.required,
      requiredFields: spec.body?.requiredFields,
      example: spec.body?.example,
      properties: (spec.body?.properties ?? []).map(prune),
    }),
  };
}

function buildPrompt(
  input: z.infer<typeof requestSchema>,
  spec: Awaited<ReturnType<typeof getDgkOpenApiSpecSummary>>,
) {
  return [
    `Operation: ${input.method} ${input.path}${input.title ? ` — ${input.title}` : ''}`,
    `Admin request: ${input.adminText}`,
    `Current path params: ${JSON.stringify(input.currentPathParams)}`,
    `Current body fields: ${JSON.stringify(input.currentBodyFields)}`,
    `Schema: ${JSON.stringify(compactSpec(spec)).slice(0, 16000)}`,
  ].join('\n');
}

export async function POST(req: NextRequest) {
  const user = await requirePermission(req, 'products:write');

  try {
    const input = requestSchema.parse(await req.json());
    const spec = await getDgkOpenApiSpecSummary(input.method as DgkOpenApiMethod, input.path);
    const prompt = buildPrompt(input, spec);
    const provider = await getAiProviderAsync();
    const cacheKey = createHash('sha256')
      .update(
        JSON.stringify({
          method: input.method,
          path: input.path,
          title: input.title,
          adminText: input.adminText,
          currentPathParams: input.currentPathParams,
          currentBodyFields: input.currentBodyFields,
          spec,
        }),
      )
      .digest('hex');
    const { data: aiData } = await chatCompletionWithRetry(
      {
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: prompt },
        ],
        response_format: { type: 'json_object' },
        temperature: 0.2,
      },
      {
        provider,
        cacheKey,
        cacheTask: 'digikala-openapi-assist',
        cacheTtlSeconds: 60 * 60 * 24 * 14,
        maxTokens: 900,
      },
    );
    const raw = String(aiData?.choices?.[0]?.message?.content ?? '').trim();

    const data = JSON.parse(raw);
    logAuditLater({
      action: 'other',
      entity: 'aiRequest',
      entityLabel: `دستیار Open API دیجیکالا ${input.method} ${input.path}`,
      summary: 'استفاده از دستیار هوش مصنوعی فرم Open API دیجیکالا',
      actor: actorFromUser(user),
      ...requestContext(req),
      metadata: {
        provider,
        method: input.method,
        path: input.path,
        title: input.title,
        promptLength: input.adminText.length,
        pathParamCount: Object.keys(data?.pathParams || {}).length,
        bodyFieldCount: Object.keys(data?.bodyFieldValues || {}).length,
        warnings: data?.warningsFa,
      },
      severity: 'low',
    });

    return NextResponse.json({
      data,
      spec,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'digikala_ai_assist_failed';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
