import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { chatCompletionWithRetry } from '@/utils/ai-proxy';
import { clampChatHistory } from '@/ai/prompt-payloads';
import { assistantAiDisabledError, loadAssistantAiProvider } from '@/services/ai/assistantProvider';
import { HttpError, requirePermission } from '@/lib/auth';
import { jsonError } from '@/lib/http';
import { actorFromUser, logAuditLater, requestContext } from '@/observability/audit-log';
import {
  generateOccasionLandings,
  generateOpportunityLandings,
  getSeoDashboard,
  runSeoBatch,
} from '@/services/seo/seoEngine';
import {
  getGscDashboard,
  getSearchConsoleInsights,
  loadDemandQueries,
  loadRankOpportunities,
  syncSearchConsole,
} from '@/services/seo/searchConsole';
import { getActiveKeywords, refreshTrends } from '@/services/seo/trendEngine';
import { intelligentWebSearch } from '@/services/seo/webSearch';

export const runtime = 'nodejs';
export const maxDuration = 300;

const requestSchema = z.object({
  message: z.string().trim().min(1).max(4000),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string(),
      }),
    )
    .optional(),
});

type AssistantAction =
  | 'get_dashboard'
  | 'get_insights'
  | 'list_demand'
  | 'list_opportunities'
  | 'list_keywords'
  | 'sync_google'
  | 'refresh_trends'
  | 'optimize_batch'
  | 'generate_landings'
  | 'web_search'
  | 'answer_only';

const allowedActions: AssistantAction[] = [
  'get_dashboard',
  'get_insights',
  'list_demand',
  'list_opportunities',
  'list_keywords',
  'sync_google',
  'refresh_trends',
  'optimize_batch',
  'generate_landings',
  'web_search',
  'answer_only',
];

// Actions that change store/SEO state (vs. read-only queries). Audited + gated.
const MUTATING_ACTIONS: AssistantAction[] = [
  'sync_google',
  'refresh_trends',
  'optimize_batch',
  'generate_landings',
];

const assistantPlanSchema = z.object({
  action: z.string().default('answer_only'),
  args: z.record(z.string(), z.unknown()).default({}),
  reply: z.string().default(''),
});

const systemPrompt = `تو دستیار سئوی فارسی برای پنل ادمین یک فروشگاه اینترنتی هستی.
فقط یک JSON معتبر برگردان، بدون markdown و بدون توضیح اضافه.
موتور سئو خودکار است؛ تو به ادمین گزارش می‌دهی و در صورت درخواست صریح، عملیات را اجرا می‌کنی.
عملیات مجاز:
- get_dashboard: خلاصه وضعیت سئو و گوگل. args {}
- get_insights: جدول‌های Search Console (صفحات پربازده، CTR پایین، مشکل ایندکس). args {limit}
- list_demand: پرتقاضاترین کوئری‌های واقعی گوگل فروشگاه. args {limit}
- list_opportunities: فرصت‌های رتبه نزدیک صفحه ۱. args {limit}
- list_keywords: کلمات کلیدی فعال. args {limit}
- sync_google: گرفتن داده تازه از Search Console. args {}
- refresh_trends: بازخوانی ترندها و کلمات کلیدی. args {}
- optimize_batch: اجرای یک دور بهینه‌سازی متادیتای صفحات ضعیف. args {batchSize}
- generate_landings: ساخت صفحات فرود و قرار دادن آن‌ها در صف تأیید (مناسبتی + فرصت رتبه). args {limit}
- web_search: جست‌وجوی هوشمند و زنده در اینترنت (ترند بازار، کار رقبا، محصولات پرتقاضا) — وقتی پاسخ در داده خود فروشگاه نیست. args {query}
- answer_only: فقط توضیح/پاسخ بدون اجرای عملیات.
برای پرسش درباره بازار، رقبا، ترندهای بیرونی یا چیزی که در داده داخلی فروشگاه نیست، از web_search با یک query دقیق فارسی استفاده کن.
برای عملیاتی که وضعیت را تغییر می‌دهد (sync_google, refresh_trends, optimize_batch, generate_landings) فقط وقتی اجرا کن که ادمین واضح درخواست کرده باشد؛ در غیر این صورت answer_only بده و توضیح بده.
ساختار پاسخ: {"action":"...","args":{...},"reply":"توضیح کوتاه فارسی از کاری که انجام می‌دهی یا دادی"}.`;

function parseAssistantJson(content: string): {
  action: AssistantAction;
  args: Record<string, unknown>;
  reply: string;
} {
  const trimmed = content
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/```$/i, '')
    .trim();
  const jsonStart = trimmed.indexOf('{');
  const jsonEnd = trimmed.lastIndexOf('}');
  if (jsonStart < 0 || jsonEnd < jsonStart) {
    throw new Error('پاسخ هوش مصنوعی ساختار معتبری نداشت. لطفاً دستور را دقیق‌تر بنویسید.');
  }
  const parsed = assistantPlanSchema.parse(JSON.parse(trimmed.slice(jsonStart, jsonEnd + 1)));
  return {
    action: allowedActions.includes(parsed.action as AssistantAction)
      ? (parsed.action as AssistantAction)
      : 'answer_only',
    args: parsed.args,
    reply: parsed.reply,
  };
}

async function askLlm(
  message: string,
  history: Array<{ role: 'user' | 'assistant'; content: string }>,
) {
  // The assistant group is off by default; when on, it runs on whichever
  // backend the panel selects (Ollama, DeepSeek or OpenAI).
  const provider = await loadAssistantAiProvider();
  if (provider === 'off') throw assistantAiDisabledError();
  const { data } = await chatCompletionWithRetry(
    {
      messages: [
        { role: 'system', content: systemPrompt },
        // Client-supplied history: bound per-turn length, not just turn count.
        ...clampChatHistory(history),
        { role: 'user', content: message },
      ],
      response_format: { type: 'json_object' },
      temperature: 0.1,
    },
    // SEO reasoning/rendering always runs on DeepSeek; GPT is reserved for the
    // internet-search action only.
    { provider, retries: 1, cacheTask: 'seo-assistant', maxTokens: 1200 },
  );
  return parseAssistantJson(String(data?.choices?.[0]?.message?.content ?? '{}'));
}

function boundedLimit(value: unknown, fallback: number, max: number): number {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return fallback;
  return Math.min(max, Math.floor(n));
}

async function executeAction(
  action: AssistantAction,
  args: Record<string, unknown>,
): Promise<unknown> {
  switch (action) {
    case 'get_dashboard': {
      const [seo, gsc] = await Promise.all([
        getSeoDashboard(),
        getGscDashboard().catch(() => null),
      ]);
      return { ...seo, gsc };
    }
    case 'get_insights':
      return getSearchConsoleInsights(boundedLimit(args.limit, 15, 50));
    case 'list_demand':
      return loadDemandQueries({ limit: boundedLimit(args.limit, 20, 50) });
    case 'list_opportunities':
      return loadRankOpportunities({ limit: boundedLimit(args.limit, 20, 50) });
    case 'list_keywords':
      return { keywords: await getActiveKeywords([], boundedLimit(args.limit, 20, 60)) };
    case 'sync_google':
      return syncSearchConsole({});
    case 'refresh_trends':
      return refreshTrends();
    case 'optimize_batch':
      return runSeoBatch({ batchSize: boundedLimit(args.batchSize, 20, 100), source: 'manual' });
    case 'generate_landings': {
      const limit = boundedLimit(args.limit, 3, 10);
      const [occasion, opportunity] = await Promise.all([
        generateOccasionLandings({ limit }),
        generateOpportunityLandings({ limit }).catch(() => undefined),
      ]);
      return { occasion, opportunity };
    }
    case 'web_search': {
      // GPT-only live internet research (all other reasoning runs on DeepSeek).
      const query = typeof args.query === 'string' && args.query.trim() ? args.query.trim() : '';
      if (!query) return { error: 'query_required' };
      return intelligentWebSearch(query);
    }
    default:
      return null;
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requirePermission(req, 'catalog:publish');
    const input = requestSchema.parse(await req.json());
    const plan = await askLlm(input.message, input.history ?? []);

    const result = await executeAction(plan.action, plan.args);

    // Audit state-changing assistant actions so the AI's effect is traceable.
    if (MUTATING_ACTIONS.includes(plan.action)) {
      logAuditLater({
        action: 'update',
        entity: 'seo-assistant',
        summary: `دستیار سئو: ${plan.action}`,
        actor: actorFromUser(user),
        metadata: { message: input.message, action: plan.action, args: plan.args },
        severity: 'medium',
        ...requestContext(req),
      });
    }

    // For web_search the real value is the synthesised answer + sources, not the
    // planner's reply — surface it directly in the chat bubble.
    let reply = plan.reply || 'درخواست انجام شد.';
    if (plan.action === 'web_search') {
      const r = result as {
        ok?: boolean;
        answer?: string;
        sources?: { url: string }[];
        error?: string;
      };
      if (r?.ok && r.answer) {
        const sources = r.sources?.length
          ? `\n\nمنابع:\n${r.sources.map((s) => s.url).join('\n')}`
          : '';
        reply = `${r.answer}${sources}`;
      } else {
        reply =
          r?.error === 'openai_key_missing'
            ? 'جست‌وجوی اینترنتی فعال نیست: کلید OpenAI تنظیم نشده.'
            : 'جست‌وجوی اینترنتی نتیجه‌ای برنگرداند.';
      }
    }

    return NextResponse.json({
      ok: true,
      action: plan.action,
      reply,
      result,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'پیام دستیار معتبر نیست.', issues: error.issues },
        { status: 422 },
      );
    }
    if (error instanceof HttpError) return jsonError(error.status, error.message);
    return jsonError(400, error instanceof Error ? error.message : 'خطا در اجرای دستیار سئو.');
  }
}
