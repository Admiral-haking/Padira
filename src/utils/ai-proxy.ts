import { createHash } from 'crypto';
import { axiosRequest } from '@/utils/axios-request';
/**
 * AI proxy for OpenAI-compatible /chat/completions endpoints (OpenAI & DeepSeek).
 * Uses the global fetch with retry/backoff on transient (5xx/network) errors.
 */
import {
  getAiProviderOrder,
  isAiFallbackEligible,
  resolveAiProvider,
  type AiProviderConfig,
} from '@/utils/ai-provider';
import { connectMongoose } from '@/lib/mongoose';
import { AiResponseCacheModel } from '@/business/model-access/ai/AiResponseCache';

export interface ChatProxyOptions {
  allowFallback?: boolean;
  /** Force a provider for this call; otherwise the AI_PROVIDER env decides. */
  provider?: string;
  retries?: number;
  retryDelay?: number;
  cacheKey?: string;
  cacheTtlSeconds?: number;
  cacheTask?: string;
  /**
   * Output-token ceiling for this call. Output tokens are the expensive half of
   * a completion, and a model that rambles past what we parse costs money for
   * text we throw away. Callers should pass the budget their parser actually
   * needs; {@link DEFAULT_MAX_TOKENS} is the backstop when they don't.
   */
  maxTokens?: number;
  /**
   * Let the model spend output tokens on internal reasoning before answering.
   *
   * DeepSeek's v4 models reason by default and bill those tokens as completion
   * tokens: in production, seo-meta spent 754 of its 881 output tokens thinking in
   * order to write a 279-character title and description, and review-summary spent
   * 551 of 600 — leaving so little for the answer that it truncated. Our prompts
   * are explicit rule sets rather than open problems, so reasoning is off unless a
   * caller asks for it.
   */
  reasoning?: boolean;
}

/**
 * Backstop output cap for callers that don't declare a budget. Deliberately
 * generous (long SEO bodies and multi-variant product JSON both fit) but finite,
 * so a looping model can't bill an unbounded completion. Override with
 * AI_MAX_OUTPUT_TOKENS.
 */
export const DEFAULT_MAX_TOKENS = Math.max(256, Number(process.env.AI_MAX_OUTPUT_TOKENS) || 4096);

/**
 * Ceiling for the one automatic retry after a truncated completion. A budget that
 * turns out to be too small must not become a permanently broken feature, but the
 * escalation still has to stop somewhere.
 */
const MAX_ESCALATED_TOKENS = Math.max(
  DEFAULT_MAX_TOKENS,
  Number(process.env.AI_MAX_OUTPUT_TOKENS_CEILING) || 16384,
);

/**
 * True when the provider stopped because it ran out of output budget rather than
 * because the answer was finished. The body is then a fragment — for the JSON
 * flows that means a string that cannot parse — so it must never be returned to a
 * caller or written to the cache as if it were a real answer.
 */
function isTruncated(data: any): boolean {
  return data?.choices?.[0]?.finish_reason === 'length';
}

const inflight = new Map<string, Promise<any>>();

/**
 * Log what a completion actually cost. DeepSeek reports cache hit/miss splits on
 * `usage` (cached prefix tokens bill at ~10% of fresh ones), so surfacing the hit
 * ratio is what makes prompt-prefix regressions visible instead of silent.
 */
function logUsage(provider: string, task: string, model: string, data: any, cached: boolean) {
  if (cached) {
    console.info(`[AI-Usage:${provider}] task=${task} model=${model} store=hit cost=0`);
    return;
  }
  const usage = data?.usage;
  if (!usage) return;
  const hit = Number(usage.prompt_cache_hit_tokens ?? 0);
  const inTokens = Number(usage.prompt_tokens ?? 0);
  const outTokens = Number(usage.completion_tokens ?? 0);
  const prefix = inTokens > 0 ? ` prefixCache=${Math.round((hit / inTokens) * 100)}%` : '';
  // Reasoning tokens bill as output but never reach the parser, so they are the
  // first thing to check when a task's cost climbs without its answers changing.
  const reasoning = Number(usage.completion_tokens_details?.reasoning_tokens ?? 0);
  const think = reasoning > 0 ? ` reasoning=${reasoning}` : '';
  console.info(
    `[AI-Usage:${provider}] task=${task} model=${model} in=${inTokens} out=${outTokens}${think}${prefix}`,
  );
}

/**
 * True when the error means the AI provider won't serve us until billing is fixed:
 * 402 Payment Required (out of credit) or 401 (bad/expired key). These are NOT
 * transient — every subsequent call in the same run will fail identically, so
 * batch callers should stop early instead of hammering N pages into N failures.
 */
export function isAiCreditError(error: unknown): boolean {
  const status = (error as { status?: number })?.status;
  return status === 402 || status === 401;
}

async function readAiResponseBody(response: any): Promise<string> {
  if (typeof response?.text === 'function') {
    return String((await response.text()) ?? '');
  }
  if (typeof response?.json === 'function') {
    const value = await response.json();
    return typeof value === 'string' ? value : JSON.stringify(value ?? {});
  }
  return '';
}

/**
 * POST a chat-completions body to the configured provider, retrying transient
 * failures. The body's `model` is overridden with the provider's default model
 * unless the caller already set a model that matches the provider family — this
 * keeps a DeepSeek-named model from being sent to OpenAI (and vice-versa).
 */
async function chatCompletionWithProvider(body: any, opts: ChatProxyOptions = {}) {
  const cfg: AiProviderConfig = resolveAiProvider(opts.provider);
  if (!cfg.apiKey) {
    throw Object.assign(new Error(`No API key configured for provider "${cfg.provider}"`), {
      status: 500,
    });
  }

  // A gateway timeout does not prove the underlying Codex execution stopped.
  // Replaying it automatically can run and bill the same generation twice.
  const retries = cfg.provider === 'codex' ? 0 : (opts.retries ?? 3);
  const retryDelay = opts.retryDelay ?? 1000;

  // Make sure the model belongs to the selected provider. If the incoming
  // model name doesn't match the family, replace it with the provider default.
  const incomingModel = String(body?.model ?? '');
  const familyMatches =
    cfg.provider === 'deepseek'
      ? /deepseek/i.test(incomingModel)
      : cfg.provider === 'ollama'
        ? // Ollama tags are arbitrary ("qwen2.5:7b-instruct", "llama3.1:8b"), so a
          // hosted model name can never be assumed to exist locally. Only the
          // configured local model is used.
          false
        : /^(gpt|o\d|chatgpt)/i.test(incomingModel);
  const { model: _incomingModel, ...bodyWithoutModel } = body ?? {};
  const payload = {
    ...bodyWithoutModel,
    ...(cfg.provider === 'codex'
      ? familyMatches && incomingModel
        ? { model: incomingModel }
        : {}
      : { model: familyMatches && incomingModel ? incomingModel : cfg.chatModel }),
    // Never leave the completion unbounded: an explicit body value wins, then the
    // caller's declared budget, then the global backstop.
    max_tokens: Number(body?.max_tokens) || opts.maxTokens || DEFAULT_MAX_TOKENS,
    // DeepSeek V4's documented switch for a non-thinking completion. The old
    // non-standard `reasoning_effort: "none"` is rejected by current V4 API
    // validation, so product imports failed before the model could respond.
    ...(cfg.provider === 'deepseek' && !opts.reasoning && body?.thinking === undefined
      ? { thinking: { type: 'disabled' } }
      : {}),
  };
  // Generation time scales with the output budget, so a fixed timeout silently
  // turns a large-but-legitimate completion into an abort. The provider has
  // already generated (and billed) those tokens by then, and the retry loop pays
  // for them again — a 90s ceiling on a 16k-token budget cost up to 4x per call.
  // Ollama runs on the app server's own CPU, an order of magnitude slower per
  // token than a hosted API, so it gets a proportionally larger window.
  const msPerToken = cfg.provider === 'ollama' ? 200 : 20;
  const requestTimeoutMs =
    cfg.provider === 'codex'
      ? 210_000
      : Math.min(
          cfg.provider === 'ollama' ? 900_000 : 300_000,
          60_000 + Number(payload.max_tokens || DEFAULT_MAX_TOKENS) * msPerToken,
        );
  const cacheKey = typeof opts.cacheKey === 'string' ? opts.cacheKey.trim() : '';
  const cacheTtlSeconds = Math.max(0, Number(opts.cacheTtlSeconds ?? 0) || 0);
  const cacheTask = opts.cacheTask || 'chat-completion';
  const requestHash = createHash('sha256').update(JSON.stringify(payload)).digest('hex');
  // Callers pass whole entities as their cache key (page HTML, risk-row payloads),
  // so the caller part is hashed rather than stored verbatim in a unique index.
  // The readable prefix is kept so entries stay debuggable by provider/model/task.
  const fullCacheKey = cacheKey
    ? `${cfg.provider}:${payload.model}:${cacheTask}:${createHash('sha256').update(cacheKey).digest('hex')}`
    : '';
  const inflightKey = fullCacheKey ? `${fullCacheKey}:${requestHash}` : '';

  if (fullCacheKey && cacheTtlSeconds > 0) {
    await connectMongoose();
    const cached = await AiResponseCacheModel.findOne({
      key: fullCacheKey,
      expiresAt: { $gt: new Date() },
      requestHash,
    })
      .lean()
      .exec();
    if (cached?.response) {
      void AiResponseCacheModel.updateOne(
        { _id: cached._id },
        { $inc: { hits: 1 }, $set: { lastUsedAt: new Date() } },
      ).exec();
      logUsage(cfg.provider, cacheTask, payload.model, cached.response, true);
      return { provider: cfg.provider, data: cached.response, status: 200, headers: new Headers() };
    }
    const running = inflight.get(inflightKey);
    if (running) return running;
  }

  const runner = (async () => {
    let lastError: any;
    let escalated = false;
    let abortRetried = false;
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        const response = await axiosRequest(`${cfg.baseUrl}/chat/completions`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(cfg.provider === 'codex'
              ? { 'x-api-key': cfg.apiKey }
              : { Authorization: `Bearer ${cfg.apiKey}` }),
          },
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(requestTimeoutMs),
          timeoutMs: requestTimeoutMs,
        });

        if (!response.ok) {
          const errorText = await readAiResponseBody(response).catch(() => 'Unknown error');
          throw Object.assign(new Error(`Request failed with status code ${response.status}`), {
            status: response.status,
            data: errorText,
          });
        }

        const rawBody = await readAiResponseBody(response);
        let data: any;
        try {
          data = JSON.parse(rawBody);
        } catch {
          throw Object.assign(
            new Error(`AI provider returned a non-JSON response (${response.status})`),
            { status: 502, data: rawBody.slice(0, 500) },
          );
        }
        logUsage(cfg.provider, cacheTask, payload.model, data, false);

        // A truncated completion is a failure, not a result. Retry once with a
        // bigger budget, then give up with an error that names the cause — the
        // callers parse JSON, and a fragment would otherwise surface as an
        // unexplained "invalid JSON" far away from the real problem.
        if (isTruncated(data)) {
          const used = Number(payload.max_tokens) || DEFAULT_MAX_TOKENS;
          if (!escalated && used < MAX_ESCALATED_TOKENS) {
            escalated = true;
            payload.max_tokens = Math.min(used * 2, MAX_ESCALATED_TOKENS);
            console.warn(
              `[AI-Proxy:${cfg.provider}] task=${cacheTask} truncated at ${used} output tokens; retrying with ${payload.max_tokens}`,
            );
            attempt -= 1; // the escalation is not one of the transient-failure retries
            continue;
          }
          throw Object.assign(
            new Error(
              `AI response was cut off at the ${used}-token output limit for task "${cacheTask}". Raise its budget (or AI_MAX_OUTPUT_TOKENS) — the reply is incomplete.`,
            ),
            { status: 502, truncated: true },
          );
        }

        if (fullCacheKey && cacheTtlSeconds > 0) {
          await connectMongoose();
          await AiResponseCacheModel.findOneAndUpdate(
            { key: fullCacheKey },
            {
              $set: {
                provider: cfg.provider,
                model: payload.model,
                task: cacheTask,
                requestHash,
                response: data,
                expiresAt: new Date(Date.now() + cacheTtlSeconds * 1000),
                lastUsedAt: new Date(),
              },
              $inc: { hits: 1 },
            },
            { upsert: true },
          ).exec();
        }
        return { provider: cfg.provider, data, status: response.status, headers: response.headers };
      } catch (error: any) {
        console.error(`[AI-Proxy:${cfg.provider}] Request failed:`, error?.message || error);

        // Don't retry 4xx (client errors) — they won't succeed on retry.
        if (error?.status && error.status >= 400 && error.status < 500) throw error;
        // Truncation already had its one escalation; retrying just buys the same
        // fragment again at full price.
        if (error?.truncated) throw error;
        // A timeout/abort means the provider was still streaming a completion it
        // will bill us for. Allow one more go for a genuine network blip, then
        // stop — three more attempts just multiplies the bill for one answer.
        const aborted =
          error?.name === 'AbortError' ||
          /abort|canceled|timeout/i.test(String(error?.message ?? ''));
        if (aborted) {
          if (abortRetried) throw error;
          abortRetried = true;
        }

        lastError = error;
        if (attempt < retries) {
          console.warn(
            `[AI-Proxy:${cfg.provider}] attempt ${attempt + 1}/${retries} failed; retrying in ${retryDelay}ms…`,
          );
          await new Promise((res) => setTimeout(res, retryDelay));
        }
      }
    }

    throw lastError;
  })();

  if (fullCacheKey && cacheTtlSeconds > 0) {
    inflight.set(inflightKey, runner);
    try {
      return await runner;
    } finally {
      inflight.delete(inflightKey);
    }
  }

  return runner;
}

/**
 * Run the configured provider order. Existing callers that explicitly request
 * DeepSeek remain unchanged unless the explicit AI_CODEX_AUTO_FALLBACK switch is
 * enabled together with AI_PROVIDER_FALLBACK=codex; new callers can use
 * AI_PROVIDER=auto without opting into Codex. Only provider availability failures
 * reach the next provider, so business validation and read-back errors stay visible.
 */
export async function chatCompletionWithRetry(body: any, opts: ChatProxyOptions = {}) {
  const providers =
    opts.allowFallback === false
      ? getAiProviderOrder(opts.provider).slice(0, 1)
      : getAiProviderOrder(opts.provider);
  let lastError: unknown;
  for (const provider of providers) {
    try {
      return await chatCompletionWithProvider(body, { ...opts, provider });
    } catch (error) {
      lastError = error;
      const hasNext = provider !== providers[providers.length - 1];
      if (!hasNext || !isAiFallbackEligible(error)) throw error;
      console.warn(
        `[AI-Proxy] provider=${provider} unavailable; falling back to ${providers[providers.indexOf(provider) + 1]}`,
      );
    }
  }
  throw lastError ?? new Error('AI provider unavailable');
}

/**
 * @deprecated Back-compat shim. Prefer {@link chatCompletionWithRetry}, which
 * honours the AI_PROVIDER switch instead of always hitting DeepSeek. Kept so the
 * old signature (body, apiKey) keeps compiling; the apiKey arg is ignored and
 * the provider/key now come from env.
 */
export async function axiosDeepseekWithRetry(
  body: any,
  _apiKey: string,
  retries: number = 3,
  retryDelay: number = 1000,
) {
  return chatCompletionWithRetry(body, { retries, retryDelay });
}
