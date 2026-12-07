import { chatCompletionWithRetry } from '@/utils/ai-proxy';
import { loadSeoAiEnabled } from './seoSettings';
import { TITLE_MIN, TITLE_MAX, DESC_MIN, DESC_MAX, type SeoEntity } from './seoAudit';

export interface GeneratedMeta {
  title: string;
  description: string;
  keywords: string[];
}

/**
 * Defence in depth for the SEO AI switch. The engine skips these phases wholesale
 * when AI is off, but the admin panel can also invoke a generator directly — this
 * makes the switch impossible to bypass from any entry point.
 */
async function assertSeoAiEnabled(): Promise<void> {
  if (await loadSeoAiEnabled()) return;
  throw Object.assign(
    new Error('تولید محتوای سئو با هوش مصنوعی خاموش است (seoAiEnabled / SEO_AI_ENABLED).'),
    { seoAiDisabled: true, status: 409 },
  );
}

const TYPE_LABEL: Record<SeoEntity['type'], string> = {
  product: 'محصول فروشگاهی',
  category: 'دسته‌بندی محصولات',
  page: 'صفحه سایت',
  blog: 'مقاله وبلاگ',
};

// Clamp to `max` chars on a word boundary (never mid-word) so an over-budget LLM
// title/description degrades gracefully instead of being hard-cut mid-word. Exported for testing.
export function clip(value: string, max: number): string {
  const trimmed = value.trim();
  if (trimmed.length <= max) return trimmed;
  const slice = trimmed.slice(0, max);
  const lastSpace = slice.lastIndexOf(' ');
  return (lastSpace > max * 0.6 ? slice.slice(0, lastSpace) : slice).trimEnd();
}

// Remove a brand suffix the LLM may have appended (e.g. "… | پادیرا", "… - پادیرا",
// or a trailing bare "پادیرا"), comparing brand-insensitively to ZWNJ/whitespace.
// The layout template re-adds the brand at render time, so storing it here duplicates it.
// Exported for testing.
export function stripTrailingBrand(title: string, brand: string | undefined): string {
  let out = title.trim();
  if (!brand) return out;
  const norm = (s: string) => s.replace(/‌/g, ' ').replace(/\s+/g, ' ').trim();
  const brandNorm = norm(brand);
  if (!brandNorm) return out;
  // Separator before the trailing brand: either a punctuation divider (| - – — : ،)
  // with optional surrounding space, OR plain whitespace/ZWNJ. This catches both the
  // templated "… | brand" form and a bare "… brand" suffix.
  const sep = '(?:[\\s\\u200c]*[|\\-–—:،][\\s\\u200c]*|[\\s\\u200c]+)';
  const brandPattern = brandNorm.split(' ').map(escapeRegExp).join('[\\s\\u200c]+');
  out = out.replace(new RegExp(`${sep}${brandPattern}\\s*$`, 'i'), '').trim();
  if (norm(out) === brandNorm) return ''; // title was nothing but the brand
  return out;
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// The layout renders a page title as `${title} | ${brand}`. So the title we store
// must leave room for that " | {brand}" suffix to keep the *rendered* title within
// Google's ~60-char budget. Returns the max length the stored (brand-free) title may
// be. Floored at TITLE_MIN so a very long brand can't collapse the budget to nothing.
// Exported for testing.
export function effectiveTitleMax(brand: string | undefined): number {
  if (!brand) return TITLE_MAX;
  const suffix = ` | ${brand.trim()}`.length;
  return Math.max(TITLE_MIN, TITLE_MAX - suffix);
}

function extractJson(content: string): any {
  // DeepSeek usually honours JSON mode, but strip code fences / prose defensively.
  const fenced = content.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const raw = (fenced ? fenced[1] : content).trim();
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  if (start === -1 || end === -1) throw new Error('no JSON object in LLM response');
  return JSON.parse(raw.slice(start, end + 1));
}

function entityCacheBase(entity: SeoEntity): string {
  return [
    entity.type,
    entity.slug || '',
    entity.title || '',
    (entity.content || '').slice(0, 1200),
    (entity.categories || []).join('|'),
  ].join('\n');
}

/**
 * Ask DeepSeek for an optimised Persian title + meta description, weaving in the
 * supplied trend/seasonal keywords naturally. Returns plain strings; the engine
 * audits the result and builds JSON-LD separately, so a slightly off-length value
 * here never produces invalid structured data.
 */
export async function generateMeta(input: {
  entity: SeoEntity;
  keywords: string[];
  brand?: string;
}): Promise<GeneratedMeta> {
  await assertSeoAiEnabled();
  const { entity, keywords, brand } = input;
  const keywordLine = keywords.length ? keywords.join('، ') : '—';
  // Reserve room for the " | {brand}" suffix the layout appends, so the rendered
  // title stays within Google's ~60-char budget.
  const titleMax = effectiveTitleMax(brand);

  const primary = keywords[0];
  const system = [
    'تو یک مهندس ارشد سئوی فارسی‌زبان هستی که برای رتبه‌ی اول گوگل و افزایش نرخ کلیک (CTR) بهینه‌سازی می‌کنی.',
    'فقط یک شیء JSON معتبر برگردان، بدون هیچ توضیح اضافه.',
    `قالب خروجی: {"title": string, "description": string, "keywords": string[]}`,
    `عنوان بین ${TITLE_MIN} تا ${titleMax} کاراکتر و توضیحات بین ${DESC_MIN} تا ${DESC_MAX} کاراکتر باشد (سقف را رد نکن).`,
    'قواعد عنوان: مهم‌ترین کلمه‌ی کلیدی را در ابتدای عنوان بیاور؛ دقیق و مطابق قصد جستجوی کاربر باشد؛ از کلیک‌بیت و وعده‌ی نادرست پرهیز کن.',
    'برای محصول، در صورت وجود مشخصه‌ی متمایزکننده (مدل، رنگ، ظرفیت، جنس) آن را در عنوان بگنجان.',
    // The site itself appends " | {brand}" to the title via the layout template, so
    // baking the brand into the LLM title here would duplicate it on the page.
    'نام برند/فروشگاه را در عنوان نیاور؛ سایت به‌صورت خودکار نام برند را به انتهای عنوان اضافه می‌کند. سقف کاراکتر فقط برای بخش بدون برند است.',
    'قواعد توضیحات: مزیت اصلی و یک فراخوان به اقدام (CTA) طبیعی داشته باشد، یکتا و غیرتکراری باشد، و کلمه‌ی کلیدی اصلی یک‌بار به‌صورت روان در آن بیاید.',
    'هرگز کلمه‌ی کلیدی را به‌زور یا تکراری (keyword stuffing) جا نده؛ فقط در صورت تناسب طبیعی.',
    'لحن انسانی و فروشگاهی باشد؛ از الگوهای تکراری هوش مصنوعی، اغراق بی‌پشتوانه، جمله‌های کلی مثل «بهترین انتخاب»، «کیفیت عالی»، «تجربه بی‌نظیر» و تکرار نام محصول پرهیز کن.',
    'اگر داده کافی درباره محصول وجود ندارد، ادعای تازه نساز؛ به مشخصات قابل مشاهده، قیمت، موجودی، مقایسه و مسیر خرید اشاره کن.',
    'فارسی روان و بدون غلط؛ از اعداد فارسی/لاتین مطابق رایج بازار استفاده کن.',
  ].join('\n');

  const user = [
    `نوع: ${TYPE_LABEL[entity.type]}`,
    brand ? `نام برند/فروشگاه: ${brand}` : '',
    `عنوان فعلی: ${entity.title || '—'}`,
    entity.categories?.length ? `دسته‌ها: ${entity.categories.join('، ')}` : '',
    `خلاصه محتوا: ${(entity.content || '—').slice(0, 1200)}`,
    primary ? `کلمه‌ی کلیدی اصلی (در ابتدای عنوان به کار ببر): ${primary}` : '',
    `سایر کلمات کلیدی هدف: ${keywordLine}`,
    'حالا بهترین عنوان و توضیحات متا را بساز و در keywords فقط کلماتی را برگردان که واقعاً در متن به کار برده‌ای.',
  ]
    .filter(Boolean)
    .join('\n');

  const { data } = await chatCompletionWithRetry(
    {
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
      temperature: 0.4,
      response_format: { type: 'json_object' },
    },
    {
      provider: 'deepseek',
      cacheTask: 'seo-meta',
      maxTokens: 700,
      cacheTtlSeconds: 60 * 60 * 24 * 30,
      cacheKey: `${entityCacheBase(entity)}\n${keywords.join('|')}\n${brand || ''}`,
    },
  );

  const content: string = data?.choices?.[0]?.message?.content ?? '';
  const parsed = extractJson(content);

  // Defence-in-depth: the layout template appends " | {brand}" at render time, so
  // strip any brand the LLM still baked into the title before clamping — otherwise
  // the brand would show up twice on the page.
  const title = clip(stripTrailingBrand(String(parsed.title ?? ''), brand), titleMax);
  const description = clip(String(parsed.description ?? ''), DESC_MAX);
  if (!title || !description) throw new Error('LLM returned empty title/description');

  const outKeywords = Array.isArray(parsed.keywords)
    ? parsed.keywords
        .map((k: unknown) => String(k).trim())
        .filter(Boolean)
        .slice(0, 12)
    : [];

  return { title, description, keywords: outKeywords };
}

export interface GeneratedBody {
  html: string;
  summary: string;
}

export interface InternalLinkTarget {
  /** Site-relative URL, e.g. "/store/electronics/phones" or "/product/foo". */
  url: string;
  /** Human label to anchor the link with (product/category name). */
  title: string;
}

/**
 * Rewrite an entity's body copy for SEO while preserving meaning. Returns clean
 * HTML (headings/paragraphs/lists only) plus a one-line summary of the changes for
 * the review queue. The engine never auto-applies this — a human approves it.
 * May weave in real internal links from `linkTargets` (and only those).
 */
export async function generateBodyRewrite(input: {
  entity: SeoEntity;
  currentHtml: string;
  keywords: string[];
  brand?: string;
  /** Real internal pages the rewrite may link to (and ONLY these). */
  linkTargets?: InternalLinkTarget[];
}): Promise<GeneratedBody> {
  await assertSeoAiEnabled();
  const { entity, currentHtml, keywords, brand, linkTargets } = input;
  const targets = (linkTargets ?? []).filter((t) => t?.url && t?.title).slice(0, 8);

  const system = [
    'تو یک نویسنده و مهندس سئوی فارسی هستی که متن را برای رتبه گرفتن در گوگل بازنویسی می‌کنی.',
    'فقط یک شیء JSON معتبر برگردان: {"html": string, "summary": string}.',
    'html فقط شامل تگ‌های ساده مجاز باشد: <h2> <h3> <p> <ul> <li> <strong> <a>. بدون <script>/<style>/استایل inline.',
    'معنی و واقعیت محصول را تغییر نده؛ فقط ساختار، خوانایی، کلمات کلیدی و جذابیت سئو را بهتر کن.',
    // The model was inventing specs (weight/dimensions/codes) absent from the source
    // and stuffing the full product title at the start of sentences. These three rules
    // target exactly that.
    'هیچ مشخصه یا عددی از خودت نساز: وزن، ابعاد، اندازه، کد، رنگ، جنس، ظرفیت و هر عدد فقط در صورتی بیاید که عیناً در «متن فعلی» آمده باشد. اگر مشخصه‌ای داده نشده، اصلاً به آن اشاره نکن — حدس نزن و گرد نکن.',
    'عنوان کامل محصول را در ابتدای جمله‌ها تکرار نکن؛ کلمه‌ی کلیدی اصلی حداکثر یکی دو بار و به‌صورت طبیعی به کار برود، نه در شروع هر پاراگراف.',
    'از عبارات کلیشه‌ای و توخالی پرهیز کن: «انتخاب عالی»، «بهترین گزینه»، «تضمین می‌کند»، «ایده‌آل است»، «راحتی و دوام» و مشابه آن‌ها را به کار نبر؛ به‌جای آن مزیت‌های مشخص و قابل‌اتکا را بنویس.',
    'لحن طبیعی و کاربردی باشد؛ متن باید واقعاً به خریدار اطلاعات بدهد، نه پر از تعریف بی‌پشتوانه باشد.',
    targets.length
      ? 'فقط و فقط از همان آدرس‌های لینک داخلی که در فهرست داده شده استفاده کن (href دقیقاً همان مقدار)؛ هرگز آدرس از خودت نساز و به هیچ سایت بیرونی لینک نده.'
      : 'هیچ لینک <a> اضافه نکن.',
    targets.length
      ? '۲ تا ۴ لینک داخلی مرتبط را به‌صورت طبیعی و فقط جایی که واقعاً به متن مربوط است در جمله‌ها بگنجان (نه فهرست لینک ته صفحه)؛ متن لینک باید توصیفی باشد.'
      : '',
    'summary یک جمله فارسی کوتاه درباره تغییرات باشد.',
  ]
    .filter(Boolean)
    .join('\n');
  const user = [
    `عنوان: ${entity.title}`,
    brand ? `برند: ${brand}` : '',
    entity.categories?.length ? `دسته‌ها: ${entity.categories.join('، ')}` : '',
    keywords.length ? `کلمات کلیدی هدف: ${keywords.join('، ')}` : '',
    targets.length
      ? `لینک‌های داخلی مجاز (فقط همین‌ها؛ هر مورد: عنوان => آدرس):\n${targets
          .map((t) => `${t.title} => ${t.url}`)
          .join('\n')}`
      : '',
    'متن فعلی (تنها منبع واقعیت؛ هیچ مشخصه یا عددی خارج از این متن نساز):',
    currentHtml.slice(0, 4000) || '—',
    'حالا نسخه بهینه‌شده را بساز.',
  ]
    .filter(Boolean)
    .join('\n');

  const { data } = await chatCompletionWithRetry(
    {
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
      temperature: 0.6,
      response_format: { type: 'json_object' },
    },
    {
      provider: 'deepseek',
      cacheTask: 'seo-body-rewrite',
      maxTokens: 3000,
      cacheTtlSeconds: 60 * 60 * 24 * 30,
      cacheKey: [
        entityCacheBase(entity),
        currentHtml.slice(0, 4000),
        keywords.join('|'),
        brand || '',
        targets.map((t) => `${t.title}=>${t.url}`).join('|'),
      ].join('\n'),
    },
  );
  const content: string = data?.choices?.[0]?.message?.content ?? '';
  const parsed = extractJson(content);
  const html = String(parsed.html ?? '').trim();
  if (!html) throw new Error('LLM returned empty body');
  return { html, summary: String(parsed.summary ?? 'بازنویسی سئو').trim() };
}

export interface GeneratedFaq {
  items: Array<{ question: string; answer: string }>;
}

/**
 * Generate Persian FAQ pairs for an entity, grounded in its real content. Used to
 * render schema.org FAQPage (a rich result). Returns clean question/answer strings;
 * the engine stores them as a reviewable suggestion, never auto-published.
 */
export async function generateFaq(input: {
  entity: SeoEntity;
  currentText: string;
  keywords: string[];
  brand?: string;
}): Promise<GeneratedFaq> {
  await assertSeoAiEnabled();
  const { entity, currentText, keywords, brand } = input;
  const system = [
    'تو یک متخصص سئوی فارسی هستی که برای صفحات فروشگاهی پرسش‌وپاسخ پرتکرار (FAQ) می‌سازی تا در نتایج گوگل به‌صورت rich result نمایش داده شود.',
    'فقط یک شیء JSON معتبر برگردان: {"items": [{"question": string, "answer": string}]}.',
    'بین ۳ تا ۵ پرسش بساز که خریدار واقعی می‌پرسد (نه پرسش‌های ساختگی یا بدیهی).',
    'پاسخ‌ها کوتاه، دقیق و فقط بر اساس اطلاعات داده‌شده باشند؛ چیزی از خودت اضافه نکن که در متن نیست.',
    'هیچ تگ HTML در پرسش/پاسخ نباشد؛ فارسی روان و بدون غلط.',
  ].join('\n');
  const user = [
    `نوع: ${TYPE_LABEL[entity.type]}`,
    `عنوان: ${entity.title || '—'}`,
    brand ? `برند/فروشگاه: ${brand}` : '',
    keywords.length
      ? `کلمات کلیدی هدف (در صورت تناسب طبیعی به کار ببر): ${keywords.join('، ')}`
      : '',
    'محتوای صفحه:',
    (currentText || '—').slice(0, 2500),
    'حالا پرسش‌وپاسخ‌های مفید بساز.',
  ]
    .filter(Boolean)
    .join('\n');

  const { data } = await chatCompletionWithRetry(
    {
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
      temperature: 0.5,
      response_format: { type: 'json_object' },
    },
    {
      provider: 'deepseek',
      cacheTask: 'seo-faq',
      maxTokens: 1200,
      cacheTtlSeconds: 60 * 60 * 24 * 30,
      cacheKey: [
        entityCacheBase(entity),
        currentText.slice(0, 2500),
        keywords.join('|'),
        brand || '',
      ].join('\n'),
    },
  );
  const content: string = data?.choices?.[0]?.message?.content ?? '';
  const parsed = extractJson(content);
  const items = Array.isArray(parsed.items)
    ? parsed.items
        .map((it: any) => ({
          question: String(it?.question ?? '').trim(),
          answer: String(it?.answer ?? '').trim(),
        }))
        .filter((it: { question: string; answer: string }) => it.question && it.answer)
        .slice(0, 5)
    : [];
  if (!items.length) throw new Error('LLM returned no FAQ items');
  return { items };
}

export interface GeneratedLanding {
  title: string;
  slug: string;
  html: string;
  description: string;
}

/**
 * Generate a seasonal/occasion landing page (e.g. Yalda, Nowruz, Black Friday).
 * Returns a draft title, URL slug, body HTML and meta description built around the
 * occasion and the store's trending keywords. Created as a draft for admin review.
 */
export async function generateLandingPage(input: {
  occasion: string;
  keywords: string[];
  brand?: string;
}): Promise<GeneratedLanding> {
  await assertSeoAiEnabled();
  const { occasion, keywords, brand } = input;
  const titleMax = effectiveTitleMax(brand);
  const system = [
    'تو یک مهندس محتوا و سئوی فارسی هستی که صفحه فرود مناسبتی برای فروشگاه اینترنتی می‌سازی.',
    'فقط یک شیء JSON معتبر برگردان: {"title": string, "slug": string, "html": string, "description": string}.',
    'slug انگلیسی، کوتاه، با خط تیره و مرتبط با مناسبت باشد (مثلا "yalda-offers").',
    `عنوان بین ${TITLE_MIN} تا ${titleMax} کاراکتر و دقیق باشد؛ نام برند را در عنوان نیاور چون سایت خودکار آن را اضافه می‌کند.`,
    'html فقط شامل <h2> <h3> <p> <ul> <li> <strong> باشد و جذاب، فروش‌محور و سئوشده.',
    `description توضیحات متا بین ${DESC_MIN} تا ${DESC_MAX} کاراکتر.`,
  ].join('\n');
  const user = [
    `مناسبت: ${occasion}`,
    brand ? `برند/فروشگاه: ${brand}` : '',
    keywords.length ? `کلمات کلیدی مرتبط: ${keywords.join('، ')}` : '',
    'یک صفحه فرود کامل برای این مناسبت بساز.',
  ]
    .filter(Boolean)
    .join('\n');

  const { data } = await chatCompletionWithRetry(
    {
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
      temperature: 0.7,
      response_format: { type: 'json_object' },
    },
    {
      provider: 'deepseek',
      cacheTask: 'seo-occasion-landing',
      maxTokens: 3000,
      cacheTtlSeconds: 60 * 60 * 24 * 90,
      cacheKey: `${occasion}\n${keywords.join('|')}\n${brand || ''}`,
    },
  );
  const content: string = data?.choices?.[0]?.message?.content ?? '';
  const parsed = extractJson(content);
  // Strip any brand the LLM appended (the layout template re-adds it) and clamp length.
  const title = clip(stripTrailingBrand(String(parsed.title ?? ''), brand), titleMax);
  const slug = String(parsed.slug ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9؀-ۿ]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const html = String(parsed.html ?? '').trim();
  if (!title || !slug || !html) throw new Error('LLM returned incomplete landing page');
  return { title, slug, html, description: clip(String(parsed.description ?? ''), DESC_MAX) };
}

/**
 * Generate a landing page built around a specific search query the store already
 * ranks for on the edge of page 1 (position 5–15). Giving the query its own
 * dedicated, well-targeted page is the cheapest way to push it onto page 1.
 * Created as a draft for admin review.
 */
export async function generateQueryLanding(input: {
  query: string;
  keywords: string[];
  brand?: string;
}): Promise<GeneratedLanding> {
  await assertSeoAiEnabled();
  const { query, keywords, brand } = input;
  const titleMax = effectiveTitleMax(brand);
  const system = [
    'تو یک مهندس محتوا و سئوی فارسی هستی که برای یک عبارت جستجوی مشخص، صفحه فرود اختصاصی و قوی برای فروشگاه اینترنتی می‌سازی تا در گوگل به صفحه اول برسد.',
    'فقط یک شیء JSON معتبر برگردان: {"title": string, "slug": string, "html": string, "description": string}.',
    'عبارت جستجوی هدف باید در عنوان (ترجیحاً ابتدای آن)، یک تیتر، و به‌صورت طبیعی در متن بیاید؛ اما keyword stuffing نکن.',
    `عنوان بین ${TITLE_MIN} تا ${titleMax} کاراکتر باشد؛ نام برند را در عنوان نیاور چون سایت خودکار آن را اضافه می‌کند.`,
    'slug انگلیسی، کوتاه، با خط تیره و مرتبط با عبارت هدف باشد.',
    'html فقط شامل <h2> <h3> <p> <ul> <li> <strong> باشد؛ محتوای واقعی، مفید، فروش‌محور و پاسخ‌گو به قصد جستجوی کاربر.',
    `description توضیحات متا بین ${DESC_MIN} تا ${DESC_MAX} کاراکتر و حاوی عبارت هدف.`,
  ].join('\n');
  const user = [
    `عبارت جستجوی هدف: ${query}`,
    brand ? `برند/فروشگاه: ${brand}` : '',
    keywords.length ? `کلمات کلیدی مرتبط: ${keywords.join('، ')}` : '',
    'یک صفحه فرود اختصاصی و کامل برای این عبارت بساز که قصد جستجوی کاربر را کامل پاسخ دهد.',
  ]
    .filter(Boolean)
    .join('\n');

  const { data } = await chatCompletionWithRetry(
    {
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
      temperature: 0.6,
      response_format: { type: 'json_object' },
    },
    {
      provider: 'deepseek',
      cacheTask: 'seo-query-landing',
      maxTokens: 3000,
      cacheTtlSeconds: 60 * 60 * 24 * 45,
      cacheKey: `${query}\n${keywords.join('|')}\n${brand || ''}`,
    },
  );
  const content: string = data?.choices?.[0]?.message?.content ?? '';
  const parsed = extractJson(content);
  // Strip any brand the LLM appended (the layout template re-adds it) and clamp length.
  const title = clip(stripTrailingBrand(String(parsed.title ?? ''), brand), titleMax);
  const slug = String(parsed.slug ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9؀-ۿ]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const html = String(parsed.html ?? '').trim();
  if (!title || !slug || !html) throw new Error('LLM returned incomplete query landing page');
  return { title, slug, html, description: clip(String(parsed.description ?? ''), DESC_MAX) };
}
