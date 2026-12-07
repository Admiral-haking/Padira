import { createHash } from 'crypto';
import { chatCompletionWithRetry } from '@/utils/ai-proxy';
import { getAiProviderAsync } from '@/utils/ai-provider';
import { assistantAiDisabledError, loadAssistantAiProvider } from '@/services/ai/assistantProvider';
import { requirePermission } from '@/lib/auth';
import { NextRequest, NextResponse } from 'next/server';
import { actorFromRequestHeaders, logAuditLater, requestContext } from '@/observability/audit-log';
import { logErrorLater } from '@/observability/error-log';

// -----------------------------
// Handler — product AI + Digikala→site extraction.
// Provider (OpenAI / DeepSeek) is chosen by the AI_PROVIDER env switch. An
// optional { provider } field in the body forces one for a single request.
// -----------------------------
export async function POST(req: NextRequest) {
  await requirePermission(req, 'products:write');

  try {
    const body = await req.json();
    // Callers in the admin assistant group tag themselves so this shared endpoint
    // can honour that group's switch without affecting the Digikala import or the
    // product/product-type chats, which also run through here.
    const assistantFeature = typeof body?.assistantFeature === 'string';
    if (assistantFeature) delete body.assistantFeature;

    const requested = typeof body?.provider === 'string' ? body.provider : undefined;
    if (requested) delete body.provider; // not part of the chat-completions schema
    const backgroundContext =
      typeof body?.backgroundContext === 'string' ? body.backgroundContext.slice(0, 120_000) : '';
    if (body && typeof body === 'object') delete body.backgroundContext;
    const incomingMessages = Array.isArray(body?.messages) ? body.messages : [];
    const messages =
      backgroundContext && incomingMessages[0]?.role === 'system'
        ? [
            {
              ...incomingMessages[0],
              content: `${incomingMessages[0].content}\n\n[BACKGROUND CONTEXT - READ ONLY]\n${backgroundContext}\n[/BACKGROUND CONTEXT]`,
            },
            ...incomingMessages.slice(1),
          ]
        : incomingMessages;
    if (messages !== incomingMessages) body.messages = messages;
    const shouldCache =
      body?.response_format?.type === 'json_object' &&
      !body?.stream &&
      messages.length > 0 &&
      messages.length <= 12;
    const cacheKey = shouldCache
      ? createHash('sha256')
          .update(
            JSON.stringify({
              model: body?.model,
              temperature: body?.temperature,
              response_format: body?.response_format,
              messages,
            }),
          )
          .digest('hex')
      : undefined;

    // Per-request override → panel setting → env → default.
    const provider = assistantFeature
      ? await (async () => {
          const group = await loadAssistantAiProvider();
          if (group === 'off') throw assistantAiDisabledError();
          return group;
        })()
      : await getAiProviderAsync(requested);
    const { data } = await chatCompletionWithRetry(body, {
      provider,
      cacheKey,
      cacheTask: 'extract-json',
      cacheTtlSeconds: shouldCache ? 60 * 60 * 24 * 7 : 0,
      // A converted product is a description, SEO pair and one attribute set per
      // variant — roughly 1.5k output tokens. This leaves generous headroom while
      // keeping the derived request timeout sane; the proxy escalates once if a
      // genuinely larger product ever needs it.
      maxTokens: 2500,
    });
    logAuditLater({
      action: 'other',
      entity: 'aiRequest',
      entityLabel: provider,
      summary: 'درخواست استخراج/تولید متن با AI',
      actor: actorFromRequestHeaders(req),
      severity: 'medium',
      metadata: {
        provider,
        model: body?.model,
        messageCount: Array.isArray(body?.messages) ? body.messages.length : undefined,
      },
      ...requestContext(req),
    });
    return NextResponse.json(data, { status: 200 });
  } catch (err: any) {
    const message = err?.message || 'Unexpected error';
    const status = Number(err?.status);
    const responseStatus = Number.isInteger(status) && status >= 400 && status < 600 ? status : 500;
    // This route powers the Digikala transfer flow. Persist the provider body
    // (without prompts or credentials) so an upstream rejection is diagnosable.
    logErrorLater({
      category: 'api',
      source: 'ai.extract',
      error: err,
      route: req.nextUrl.pathname,
      method: req.method,
      metadata: { status: responseStatus, providerResponse: err?.data },
    });
    return NextResponse.json({ error: message }, { status: responseStatus });
  }
}
