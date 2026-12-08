import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requirePermission } from '@/lib/auth';
import { assistantAiDisabledError, loadAssistantAiProvider } from '@/services/ai/assistantProvider';
import { chatCompletionWithRetry } from '@/utils/ai-proxy';
import { actorFromUser, logAuditLater, requestContext } from '@/observability/audit-log';
import { TITLE_MIN, TITLE_MAX, DESC_MIN, DESC_MAX } from '@/services/seo/seoAudit';

export const runtime = 'nodejs';

const requestSchema = z.object({
  provider: z.enum(['openai', 'deepseek']).optional(),
  title: z.string().trim().min(2),
  keywords: z.string().trim().optional().default(''),
  tone: z.string().trim().optional().default('حرفه‌ای، روان و مناسب فروشگاه لوازم قنادی'),
});

/**
 * Standing rules for the draft. Kept as a stable system message so it stays a
 * cacheable prefix, and so the per-request message carries only the topic.
 */
const SYSTEM_PROMPT = [
  'تو یک نویسنده و مهندس سئوی فارسی هستی که برای وبلاگ یک فروشگاه اینترنتی مقاله می‌نویسی.',
  'فقط یک شیء JSON معتبر برگردان، بدون markdown و بدون توضیح اضافه.',
  'قالب خروجی: {"title": string, "slug": string, "excerpt": string, "content": string, "seoTitle": string, "seoDescription": string, "tags": string[]}',
  `seoTitle بین ${TITLE_MIN} تا ${TITLE_MAX} کاراکتر و seoDescription بین ${DESC_MIN} تا ${DESC_MAX} کاراکتر باشد؛ سقف را رد نکن.`,
  'slug انگلیسی، کوتاه و با خط تیره باشد و دقیقاً با الگوی ^[a-z0-9]+(?:-[a-z0-9]+)*$ بخواند: فارسی را به لاتین برگردان (مثلاً «کاکائو» → "kakao")، فقط a-z و 0-9 و خط تیره.',
  'excerpt یک خلاصه‌ی ۱ تا ۲ جمله‌ای برای کارت مقاله باشد.',
  'content فقط HTML تمیز با <h2> <h3> <p> <ul> <li> <strong> باشد — بدون markdown، بدون <script>/<style>، بدون استایل inline و بدون تگ <h1>.',
  'ساختار مقاله: یک مقدمه‌ی کوتاه، سپس ۳ تا ۵ بخش با تیتر <h2>، و یک جمع‌بندی کوتاه با فراخوان به اقدام طبیعی.',
  'طول مقاله بین ۷۰۰ تا ۱۲۰۰ کلمه‌ی فارسی باشد.',
  'کلمه‌ی کلیدی اصلی را در seoTitle، در مقدمه و در یکی از تیترها بیاور، اما keyword stuffing نکن.',
  'ادعای نادرست، آمار ساختگی، قیمت و تاریخ من‌درآوردی ننویس؛ چیزی که نمی‌دانی را کلی و بی‌عدد بنویس.',
  'از عبارات کلیشه‌ای مثل «بهترین انتخاب»، «کیفیت بی‌نظیر»، «تجربه‌ای فراموش‌نشدنی» و از الگوهای تکراری هوش مصنوعی پرهیز کن؛ هر پاراگراف باید اطلاعات تازه بدهد.',
  'فارسی روان و بدون غلط املایی/دستوری؛ جمله‌های ناتمام و تکرار مطلب ممنوع.',
  'tags بین ۳ تا ۶ برچسب کوتاه فارسی و مرتبط باشد.',
].join('\n');

function buildUserMessage(input: z.infer<typeof requestSchema>) {
  return [
    `عنوان پیشنهادی: ${input.title}`,
    input.keywords ? `کلمات کلیدی هدف: ${input.keywords}` : '',
    `لحن: ${input.tone}`,
    'حالا مقاله را بنویس.',
  ]
    .filter(Boolean)
    .join('\n');
}

export async function POST(req: NextRequest) {
  const actor = await requirePermission(req, 'catalog:publish');

  try {
    const input = requestSchema.parse(await req.json());
    // Part of the admin assistant group: off by default, otherwise on whichever
    // backend the panel selects. An explicit per-request provider still wins.
    const group = await loadAssistantAiProvider();
    if (group === 'off') throw assistantAiDisabledError();
    const provider = input.provider ?? group;

    // Per-provider model overrides remain configurable from the settings panel;
    // an empty value falls through to the provider default in the proxy.
    const model =
      provider === 'deepseek'
        ? process.env.BLOG_AI_DEEPSEEK_MODEL
        : provider === 'openai'
          ? process.env.BLOG_AI_OPENAI_MODEL
          : undefined;

    const { data: completion } = await chatCompletionWithRetry(
      {
        ...(model ? { model } : {}),
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: buildUserMessage(input) },
        ],
        response_format: { type: 'json_object' },
        temperature: 0.7,
      },
      {
        provider,
        cacheTask: 'blog-post-draft',
        // Deliberately uncached: regenerating to get a different draft of the same
        // title is the normal way this endpoint is used.
        maxTokens: 4000,
      },
    );

    const raw = String(completion?.choices?.[0]?.message?.content ?? '').trim();
    const data = JSON.parse(raw);
    logAuditLater({
      action: 'other',
      entity: 'aiRequest',
      entityLabel: input.title,
      summary: 'تولید پیش‌نویس نوشته بلاگ با AI',
      actor: actorFromUser(actor),
      severity: 'medium',
      metadata: { provider, title: input.title, keywords: input.keywords },
      ...requestContext(req),
    });

    return NextResponse.json({ data });
  } catch (error) {
    console.error('[blog-ai] generation failed', error);
    const message = error instanceof Error ? error.message : 'blog_ai_failed';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
