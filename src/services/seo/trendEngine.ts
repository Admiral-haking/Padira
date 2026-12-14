import { axiosRequest } from '@/utils/axios-request';
import { connectMongoose } from '@/lib/mongoose';
import { chatCompletionWithRetry } from '@/utils/ai-proxy';
import { loadSeoAiEnabled } from './seoSettings';
import { SeoKeywordModel } from '@/models/seo/SeoKeyword';
import CategoryModel from '@/models/catalog/Category';
import { loadDemandQueries } from './searchConsole';

export interface RawTrend {
  term: string;
  kind?: 'trend' | 'seasonal' | 'occasion' | 'evergreen';
  intent?: 'transactional' | 'informational' | 'navigational';
  score?: number;
  difficulty?: number;
  occasion?: string;
  categories?: string[];
  validDays?: number;
  source?: 'deepseek' | 'calendar' | 'external' | 'gsc' | 'web';
}

/**
 * Pluggable trend source. Today only the DeepSeek+calendar provider is wired, but
 * an external trends API (Google Trends proxy, marketplace bestsellers…) can be
 * added by implementing this and registering it in `collectTrends`.
 */
export interface TrendContext {
  now: Date;
  /** Real store category names, so discovery is grounded in what's actually sold. */
  storeCategories?: string[];
}

export interface TrendProvider {
  name: string;
  fetchTrends(context: TrendContext): Promise<RawTrend[]>;
}

function extractJsonArray(content: string): any[] {
  const fenced = content.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const raw = (fenced ? fenced[1] : content).trim();
  const start = raw.indexOf('[');
  const end = raw.lastIndexOf(']');
  if (start === -1 || end === -1) return [];
  try {
    const parsed = JSON.parse(raw.slice(start, end + 1));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * DeepSeek-backed provider: given today's date, it returns Persian e-commerce
 * keywords for upcoming Iranian/global occasions (Nowruz, Yalda, Black Friday,
 * back-to-school…) and seasonal shopping intent.
 */
export const deepseekTrendProvider: TrendProvider = {
  name: 'deepseek',
  async fetchTrends({ now, storeCategories }) {
    const iso = now.toISOString().slice(0, 10);
    const cats = (storeCategories ?? []).filter(Boolean).slice(0, 40);
    const system = [
      'تو متخصص ارشد تحقیق کلمات کلیدی و سئوی بازار ایران برای فروشگاه‌های اینترنتی هستی.',
      'فقط یک آرایه JSON معتبر برگردان، بدون هیچ توضیح اضافه.',
      'هر عنصر دقیقاً این کلیدها را داشته باشد: {"term": string, "kind": "trend|seasonal|occasion|evergreen", "intent": "transactional|informational|navigational", "score": 0..100, "difficulty": 0..100, "occasion": string|null, "categories": string[], "validDays": number}',
      'فقط عبارت‌هایی پیشنهاد بده که واقعاً در گوگل/مارکت‌پلیس‌های ایران جستجو می‌شوند (نه عبارت‌های ساختگی).',
      'score یعنی حجم/اهمیت جستجو و difficulty یعنی سختی رقابت؛ هر دو را واقع‌بینانه تخمین بزن.',
      'ترکیبی متعادل بده: عبارت‌های خرید‌محور (transactional) و دم‌بلند (long-tail) را در اولویت بگذار، نه فقط کلمات کلی.',
    ].join('\n');
    const user = [
      `تاریخ میلادی امروز: ${iso}`,
      cats.length
        ? `دسته‌بندی‌های واقعی این فروشگاه (کلمات کلیدی باید با همین‌ها مرتبط و قابل‌فروش باشند): ${cats.join('، ')}`
        : 'دسته‌بندی مشخصی در دسترس نیست؛ برای یک فروشگاه عمومی ایرانی پیشنهاد بده.',
      'با توجه به این دسته‌ها و مناسبت‌ها/فصل‌های نزدیک (ایرانی و جهانی) در ۶۰ روز آینده،',
      '۲۰ تا ۳۰ کلمه/عبارت کلیدی فارسیِ پرجستجو و خرید‌محور پیشنهاد بده.',
      'حداقل نیمی از موارد باید عبارت‌های دم‌بلند (۳ کلمه به بالا) و مرتبط با قصد خرید باشند.',
      'برای هر مورد: نوع، قصد جستجو، امتیاز، سختی رقابت، مناسبت مرتبط (در صورت وجود)، دسته‌های مرتبط و روز اعتبار را مشخص کن.',
    ].join('\n');

    const { data } = await chatCompletionWithRetry(
      {
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
        temperature: 0.4,
      },
      { cacheTask: 'seo-trends', maxTokens: 2000 },
    );
    const content: string = data?.choices?.[0]?.message?.content ?? '';
    return extractJsonArray(content).map((item) => ({ ...item, source: 'deepseek' as const }));
  },
};

/**
 * External trends API provider, activated only when `SEO_TRENDS_API_URL` is set.
 * Expects the endpoint to return either an array of trend objects or `{ items|data:
 * [...] }`; each item maps loosely onto RawTrend (term/keyword, score, occasion,
 * categories). This is the plug point for a real trends feed (Google Trends proxy,
 * marketplace bestsellers, a paid API…) without touching the engine.
 */
export const externalTrendProvider: TrendProvider = {
  name: 'external',
  async fetchTrends() {
    const url = process.env.SEO_TRENDS_API_URL;
    if (!url) return [];
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (process.env.SEO_TRENDS_API_KEY) {
      headers.Authorization = `Bearer ${process.env.SEO_TRENDS_API_KEY}`;
    }
    const response = await axiosRequest(url, { headers, signal: AbortSignal.timeout(20000) });
    if (!response.ok) return [];
    const payload = await response.json().catch(() => null);
    const list: any[] = Array.isArray(payload)
      ? payload
      : Array.isArray(payload?.items)
        ? payload.items
        : Array.isArray(payload?.data)
          ? payload.data
          : [];
    return list
      .map((item) => ({
        term: String(item.term ?? item.keyword ?? item.query ?? '').trim(),
        kind: 'trend' as const,
        score: Number(item.score ?? item.value ?? item.interest ?? 60),
        occasion: item.occasion ?? undefined,
        categories: Array.isArray(item.categories) ? item.categories : [],
        validDays: Number(item.validDays ?? 30),
        source: 'external' as const,
      }))
      .filter((trend) => trend.term);
  },
};

/**
 * Real-demand provider: mines the store's own Google Search Console query data —
 * the actual terms people search and find the store via. Unlike the DeepSeek
 * provider (which estimates demand), this is measured demand, so it gets a high
 * floor score and is always trusted. No-op until GSC has synced query data.
 */
export const gscTrendProvider: TrendProvider = {
  name: 'gsc',
  async fetchTrends() {
    const demand = await loadDemandQueries({ minImpressions: 5, limit: 40 }).catch(() => []);
    if (!demand.length) return [];
    const maxImpr = Math.max(...demand.map((d) => d.impressions), 1);
    return demand.map((d) => ({
      term: d.query,
      kind: 'trend' as const,
      // Real buyer-finding queries → transactional intent.
      intent: 'transactional' as const,
      // Score relative to the strongest measured query (60..100 floor of 60).
      score: Math.round(60 + (d.impressions / maxImpr) * 40),
      // Already ranking, so competition is effectively known/winnable.
      difficulty: 30,
      validDays: 30,
      source: 'gsc' as const,
    }));
  },
};

/**
 * Live-web provider: uses OpenAI Responses + web_search to inspect current Persian
 * ecommerce demand and competitor language. DeepSeek estimates trends from model
 * knowledge; this provider grounds the keyword store in fresh public web signals.
 * It is best-effort and silently no-ops without OPENAI_API_KEY.
 */
export const liveWebTrendProvider: TrendProvider = {
  name: 'web',
  async fetchTrends({ now, storeCategories }) {
    if (!process.env.OPENAI_API_KEY) return [];

    const cats = (storeCategories ?? []).filter(Boolean).slice(0, 30);
    const input = [
      `تاریخ امروز: ${now.toISOString().slice(0, 10)}`,
      cats.length
        ? `دسته‌بندی‌های فروشگاه: ${cats.join('، ')}`
        : 'فروشگاه عمومی ایرانی با تمرکز بر خرید آنلاین.',
      'در وب فارسی و مارکت‌پلیس‌های ایران جست‌وجو کن و ۱۵ تا ۲۵ عبارت جستجوی تازه، واقعی و خرید‌محور پیشنهاد بده.',
      'روی عبارت‌های قابل رتبه‌گیری، دم‌بلند، طبیعی و انسانی تمرکز کن؛ عبارت‌های کلی و تکراری نده.',
      'فقط JSON array معتبر برگردان. هر آیتم: {"term": string, "kind": "trend|seasonal|occasion|evergreen", "intent": "transactional|informational|navigational", "score": 0..100, "difficulty": 0..100, "occasion": string|null, "categories": string[], "validDays": number}',
    ].join('\n');

    const response = await axiosRequest('https://api.openai.com/v1/responses', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: process.env.SEO_SEARCH_MODEL || 'gpt-4o',
        tools: [{ type: 'web_search' }],
        instructions: [
          'تو پژوهشگر ارشد سئوی فارسی برای فروشگاه اینترنتی ایرانی هستی.',
          'با جست‌وجوی واقعی در وب، فقط کلمات کلیدی قابل استفاده و به‌روز بده.',
          'خروجی فقط JSON array باشد؛ بدون متن توضیحی.',
        ].join('\n'),
        input,
      }),
      signal: AbortSignal.timeout(90_000),
    });

    if (!response.ok) return [];
    const payload = await response.json().catch(() => null);
    const text =
      typeof payload?.output_text === 'string'
        ? payload.output_text
        : (payload?.output ?? [])
            .flatMap((item: any) => item?.content ?? [])
            .map((part: any) => part?.text)
            .filter((part: unknown): part is string => typeof part === 'string')
            .join('\n');

    return extractJsonArray(text).map((item) => ({ ...item, source: 'web' as const }));
  },
};

// Pull active category names so keyword discovery is grounded in the real catalog.
async function loadStoreCategories(): Promise<string[]> {
  try {
    const rows = await CategoryModel.find({}).select({ name: 1 }).limit(80).lean();
    return rows.map((r: any) => String(r.name ?? '').trim()).filter(Boolean);
  } catch {
    return [];
  }
}

async function collectTrends(now: Date): Promise<RawTrend[]> {
  // gscTrendProvider is measured demand from our own Search Console data and costs
  // nothing, so it runs regardless. The two model-backed providers — the DeepSeek
  // estimator and the GPT web-search one — are part of the SEO engine's AI spend
  // and follow the same master switch as the generators.
  const aiEnabled = await loadSeoAiEnabled();
  const providers: TrendProvider[] = [gscTrendProvider];
  if (aiEnabled) providers.push(deepseekTrendProvider);
  if (aiEnabled && process.env.SEO_LIVE_WEB_TRENDS !== 'false')
    providers.push(liveWebTrendProvider);
  // Only query the external feed when it's configured, so the default setup keeps
  // working with zero extra config.
  if (process.env.SEO_TRENDS_API_URL) providers.push(externalTrendProvider);
  const storeCategories = await loadStoreCategories();
  const results = await Promise.allSettled(
    providers.map((p) => p.fetchTrends({ now, storeCategories })),
  );
  const out: RawTrend[] = [];
  for (const r of results) if (r.status === 'fulfilled') out.push(...r.value);
  return out;
}

/**
 * Refresh the keyword store. Deactivates expired terms, then upserts the freshly
 * collected ones (deduped by term+occasion). Returns how many were written.
 */
export async function refreshTrends(
  now = new Date(),
): Promise<{ written: number; expired: number }> {
  await connectMongoose();

  const expired = await SeoKeywordModel.updateMany(
    { active: true, validTo: { $lt: now } },
    { $set: { active: false } },
  );

  const trends = await collectTrends(now);
  let written = 0;
  for (const t of trends) {
    const term = String(t.term ?? '').trim();
    if (!term) continue;
    const validDays = Number.isFinite(t.validDays) ? Math.max(1, Number(t.validDays)) : 45;
    const validTo = new Date(now.getTime() + validDays * 86400000);
    const intent =
      t.intent === 'informational' || t.intent === 'navigational' ? t.intent : 'transactional';
    const difficulty = Math.min(100, Math.max(0, Number(t.difficulty ?? 50)));
    await SeoKeywordModel.updateOne(
      { term, occasion: t.occasion ?? null },
      {
        $set: {
          kind: t.kind ?? 'trend',
          intent,
          score: Math.min(100, Math.max(0, Number(t.score ?? 50))),
          difficulty,
          occasion: t.occasion,
          categories: Array.isArray(t.categories) ? t.categories.slice(0, 8) : [],
          source: t.source ?? 'deepseek',
          validFrom: now,
          validTo,
          active: true,
        },
      },
      { upsert: true },
    );
    written += 1;
  }

  return { written, expired: expired.modifiedCount ?? 0 };
}

/**
 * Top active keywords, optionally biased toward an entity's categories. Returns
 * just the terms, highest score first, ready to feed the meta generator.
 */
export async function getActiveKeywords(categories: string[] = [], limit = 6): Promise<string[]> {
  await connectMongoose();
  const now = new Date();
  const docs = await SeoKeywordModel.find({
    active: true,
    $or: [{ validTo: { $gte: now } }, { validTo: { $exists: false } }],
  })
    .sort({ score: -1 })
    .limit(60)
    .lean();

  // Token sets of the entity's categories for fuzzy (substring/word) matching, so
  // "پودر کاکائو تلخ" still matches a "پودر کاکائو" keyword category.
  const catTokens = new Set(
    categories.flatMap((c) =>
      c
        .toLowerCase()
        .split(/[\s،,/|]+/)
        .filter(Boolean),
    ),
  );
  const tokenOverlap = (keywordCats: string[]) =>
    keywordCats.some((c) => {
      const lc = c.toLowerCase();
      return [...catTokens].some((t) => t && (lc.includes(t) || t.includes(lc)));
    });

  const ranked = docs
    .map((d: any) => {
      const overlap = tokenOverlap(d.categories ?? []);
      // Reward search volume + buyer intent + category relevance; penalise hard
      // competition so winnable, on-catalogue terms surface first.
      const intentBonus = d.intent === 'transactional' ? 15 : d.intent === 'navigational' ? 5 : 0;
      const difficultyPenalty = Number(d.difficulty ?? 50) * 0.25;
      const weight = (d.score ?? 0) + (overlap ? 50 : 0) + intentBonus - difficultyPenalty;
      return { term: d.term as string, weight };
    })
    .sort((a, b) => b.weight - a.weight);

  const seen = new Set<string>();
  const out: string[] = [];
  for (const r of ranked) {
    if (seen.has(r.term)) continue;
    seen.add(r.term);
    out.push(r.term);
    if (out.length >= limit) break;
  }
  return out;
}
