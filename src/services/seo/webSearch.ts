import { axiosRequest } from '@/utils/axios-request';
import { loadAssistantAiProvider } from '@/services/ai/assistantProvider';

/**
 * Intelligent internet search for the SEO engine — the ONLY place GPT/OpenAI is
 * used for reasoning (all SEO text generation runs on DeepSeek). It uses OpenAI's
 * Responses API with the built-in `web_search` tool, so the model actually
 * browses the live web and returns a synthesised, Persian answer with sources —
 * far better than asking a plain LLM (which only knows its training cut-off).
 *
 * Used for market/competitor/trend research the store's own Google data can't
 * answer. Best-effort: a missing key or API error returns a clear, non-throwing
 * result so the assistant degrades gracefully instead of crashing.
 */

// web_search needs a browsing-capable model; 3.5-turbo can't, so default to a
// current model and let SEO_SEARCH_MODEL override.
const SEARCH_MODEL = process.env.SEO_SEARCH_MODEL || 'gpt-4o';

/**
 * This is the one flow that runs on a browsing-capable GPT model, making it the
 * most expensive call in the codebase per request. Both ends are bounded: the
 * store context the caller prepends, and the answer the model writes back.
 */
const MAX_CONTEXT_CHARS = 4000;
const MAX_ANSWER_TOKENS = 1500;

export type WebSearchSource = { title?: string; url: string };

export type WebSearchResult = {
  ok: boolean;
  answer: string;
  sources: WebSearchSource[];
  model?: string;
  error?: string;
};

const SYSTEM_PROMPT = [
  'تو پژوهشگر بازار و سئوی فارسی‌زبان برای یک فروشگاه اینترنتی ایرانی هستی.',
  'با جست‌وجوی واقعی در وب به سؤال پاسخ بده و خلاصه‌ای دقیق، به‌روز و کاربردی به فارسی بده.',
  'روی نیاز بازار، محصولات و کلمات کلیدی پرتقاضا، و کارهای رقبا تمرکز کن.',
  'اگر داده کافی نیست، صادقانه بگو. از حدس بدون منبع پرهیز کن.',
  'پاسخ را کوتاه و قابل‌اقدام بنویس: حداکثر ۵ بند، هر بند یک یافته‌ی مشخص با عدد یا نمونه‌ی واقعی.',
  'مقدمه‌چینی و جمع‌بندی کلی ننویس؛ مستقیم سراغ یافته‌ها برو.',
].join('\n');

/** Pull the synthesised text out of a Responses API payload (output_text or message parts). */
function extractAnswer(data: any): string {
  if (typeof data?.output_text === 'string' && data.output_text.trim()) {
    return data.output_text.trim();
  }
  const parts: string[] = [];
  for (const item of data?.output ?? []) {
    if (item?.type !== 'message') continue;
    for (const c of item?.content ?? []) {
      if (typeof c?.text === 'string') parts.push(c.text);
    }
  }
  return parts.join('\n').trim();
}

/** Collect cited URLs from web_search annotations across the response. */
function extractSources(data: any): WebSearchSource[] {
  const out: WebSearchSource[] = [];
  const seen = new Set<string>();
  for (const item of data?.output ?? []) {
    for (const c of item?.content ?? []) {
      for (const a of c?.annotations ?? []) {
        const url = a?.url ?? a?.citation?.url;
        if (typeof url === 'string' && !seen.has(url)) {
          seen.add(url);
          out.push({ url, title: a?.title ?? a?.citation?.title });
        }
      }
    }
  }
  return out.slice(0, 10);
}

/**
 * Run an intelligent web search and return a synthesised Persian answer + sources.
 * `context` (optional) lets the caller ground the query in store data.
 */
export async function intelligentWebSearch(
  query: string,
  options: { context?: string } = {},
): Promise<WebSearchResult> {
  const clean = query.trim();
  if (!clean) return { ok: false, answer: '', sources: [], error: 'empty_query' };

  // Live browsing is an OpenAI Responses-API capability. Ollama and DeepSeek have
  // no equivalent, so on those backends this cannot be a *web* search at all —
  // it would be a local model recalling stale training data. Answering market and
  // competitor questions from that would be indistinguishable from invention, so
  // the feature reports itself unavailable rather than returning something an
  // admin could mistake for research.
  const provider = await loadAssistantAiProvider();
  if (provider === 'off') {
    return { ok: false, answer: '', sources: [], error: 'assistant_ai_disabled' };
  }
  if (provider !== 'openai') {
    return { ok: false, answer: '', sources: [], error: `web_search_unavailable_on_${provider}` };
  }
  // SEO research is optional; missing credentials should degrade the feature rather than crash cron/admin flows.
  if (!process.env.OPENAI_API_KEY) {
    return { ok: false, answer: '', sources: [], error: 'openai_key_missing' };
  }

  // When store-specific context is available, prepend it so the search answer is anchored
  // in this merchant's catalogue and not just generic market commentary. The context is
  // caller-assembled store data, so it is clamped rather than trusted to be small.
  const context = options.context?.trim().slice(0, MAX_CONTEXT_CHARS);
  const input = context ? `زمینه فروشگاه:\n${context}\n\nسؤال: ${clean}` : clean;

  try {
    const response = await axiosRequest('https://api.openai.com/v1/responses', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: SEARCH_MODEL,
        tools: [{ type: 'web_search' }],
        instructions: SYSTEM_PROMPT,
        input,
        max_output_tokens: MAX_ANSWER_TOKENS,
      }),
      signal: AbortSignal.timeout(90_000),
    });

    if (!response.ok) {
      await response.text().catch(() => '');
      return {
        ok: false,
        answer: '',
        sources: [],
        error: `openai_${response.status}`,
        model: SEARCH_MODEL,
      };
    }

    const data = await response.json();
    const answer = extractAnswer(data);
    if (!answer)
      return { ok: false, answer: '', sources: [], error: 'empty_answer', model: SEARCH_MODEL };

    return { ok: true, answer, sources: extractSources(data), model: SEARCH_MODEL };
  } catch (error) {
    return {
      ok: false,
      answer: '',
      sources: [],
      error: error instanceof Error ? error.message : String(error),
      model: SEARCH_MODEL,
    };
  }
}
