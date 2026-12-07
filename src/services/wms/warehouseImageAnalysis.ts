import OpenAI from 'openai';

/**
 * AI analysis of a warehouse floor-plan/photo into a precise, placeable layout.
 *
 * Text AI must not use the banned GPT models elsewhere. This warehouse
 * image-analysis / section-building path is the single sanctioned gpt-5.5
 * exception.
 */

export type AnalyzedItemType =
  | 'rack'
  | 'shelf'
  | 'row'
  | 'aisle'
  | 'column'
  | 'wall'
  | 'pallet'
  | 'dock';

export interface AnalyzedItem {
  type: AnalyzedItemType;
  zoneCode: string;
  /** Centre position in metres, origin at the warehouse centre (x: width, z: depth). */
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  /** Rotation around the vertical axis, degrees. */
  rotationY: number;
}

export interface WarehouseAnalysis {
  warehouse: { width: number; depth: number; height: number };
  items: AnalyzedItem[];
}

export type WarehouseImageMediaType = 'image/png' | 'image/jpeg' | 'image/webp' | 'image/gif';

export interface WarehouseImageSource {
  imageBase64: string;
  mediaType: WarehouseImageMediaType;
  name?: string;
}

type JsonRecord = Record<string, unknown>;

const MODEL = 'gpt-5.5';
const WAREHOUSE_DEFAULT = { width: 42, depth: 28, height: 8 };
const MAX_ITEMS = 160;
const MAX_IMAGES = 8;

const ITEM_TYPES: AnalyzedItemType[] = [
  'rack',
  'shelf',
  'row',
  'aisle',
  'column',
  'wall',
  'pallet',
  'dock',
];

const DEFAULT_ITEM_SIZE: Record<
  AnalyzedItemType,
  { width: number; depth: number; height: number }
> = {
  rack: { width: 4, depth: 1.2, height: 2 },
  shelf: { width: 3, depth: 1, height: 0.5 },
  row: { width: 8, depth: 1.2, height: 0.08 },
  aisle: { width: 8, depth: 2.5, height: 0.05 },
  column: { width: 0.6, depth: 0.6, height: 3 },
  wall: { width: 8, depth: 0.25, height: 3 },
  pallet: { width: 1.2, depth: 1, height: 0.2 },
  dock: { width: 4, depth: 3, height: 0.2 },
};

const SYSTEM_PROMPT = [
  'تو یک مهندس ارشد طراحی، قفسه‌بندی و چیدمان انبار هستی.',
  'یک یا چند عکس/پلان از یک انبار دریافت می‌کنی و باید همه آن‌ها را با هم بررسی کنی.',
  'خروجی نهایی باید یک چیدمان واحد، دقیق، بدون تکرار و قابل ذخیره در سیستم WMS باشد.',
  'خروجی باید برای پلان دوبعدی و نقشه سه‌بعدی قابل استفاده باشد، نه صرفاً توضیح تصویری یا تخمین کلی.',
  '',
  'روش تحلیل چندعکسی:',
  '- همه تصاویر متعلق به یک انبار یا یک پروژه طراحی هستند، مگر این‌که تفاوت واضحی دیده شود.',
  '- تصویر پلان، اگر وجود دارد، منبع اصلی موقعیت و ابعاد دوبعدی است.',
  '- عکس‌های زاویه‌دار/واقعی را برای تشخیص ارتفاع، نوع سازه، تعداد ردیف‌ها، محل ستون‌ها، داک‌ها و موانع استفاده کن.',
  '- اگر چند تصویر یک بخش را نشان می‌دهند، آن بخش را فقط یک بار در items بیاور و اطلاعات تصاویر را با هم ادغام کن.',
  '- اگر دو تصویر تناقض دارند، پلان و واضح‌ترین تصویر را ترجیح بده و خروجی محافظه‌کارانه بده.',
  '- هیچ توضیحی درباره تصاویر جداگانه ننویس؛ فقط JSON چیدمان نهایی را برگردان.',
  '',
  'قواعد هندسی و مقیاس:',
  '- واحد تمام اعداد متر است.',
  '- مبدأ مختصات مرکز انبار است؛ محور x عرض و محور z عمق است.',
  '- اگر مقیاس واقعی تصویر نامشخص بود، تصویر را روی چارچوب 42×28 متر مقیاس کن.',
  '- اگر یک بعد واقعی از متن/برچسب/در/پالت/قفسه قابل برداشت بود، از آن برای مقیاس کل پلان استفاده کن.',
  '- موقعیت هر جزء مرکز آن جزء است، نه گوشه.',
  '- چرخش با rotationY و بر حسب درجه است؛ ردیف‌های موازی باید زاویه یکسان داشته باشند.',
  '- دیوارها، ستون‌ها، درها/داک‌ها، راهروها، قفسه‌ها، رگال‌ها و پالت‌ها را جداگانه تشخیص بده.',
  '- راهروها باید فضای عبور واقعی را نشان دهند و با قفسه‌ها روی هم نیفتند.',
  '- برای قفسه‌ها/رگال‌های طولانی، هر ردیف فیزیکی را به یک جزء row/rack منطقی تبدیل کن، نه تعداد زیادی جزء ریز و بی‌فایده.',
  '- ستون‌ها، دیوارها، داک‌ها و راهروهای اصلی حتی اگر ظرفیت ندارند باید در خروجی بیایند، چون در طراحی مسیر مهم‌اند.',
  '- zoneCode را بر اساس نواحی واقعی انبار بساز: A, B, C یا INBOUND, PICK, STORAGE, DOCK.',
  '- فاصله‌های عبور را حفظ کن: راهروی اصلی معمولاً 2 تا 3.5 متر، راهروی فرعی 1.2 تا 2 متر، مگر تصویر خلافش را نشان دهد.',
  '- اگر عکس پرسپکتیو است، ابتدا مرز کف را تخمین بزن، سپس اجزا را به نمای بالا تبدیل کن.',
  '- اگر بخشی مبهم است، تخمین محافظه‌کارانه بزن و از ساخت اجزای خیالی زیاد خودداری کن.',
  '- اعداد را با دقت حدود 0.25 متر گرد کن.',
  '',
  `type هر جزء فقط یکی از این‌ها باشد: ${ITEM_TYPES.join(', ')}.`,
  'فقط یک شیء JSON معتبر برگردان، بدون Markdown و بدون توضیح اضافه، دقیقاً با این قالب:',
  '{"warehouse":{"width":number,"depth":number,"height":number},"items":[{"type":string,"zoneCode":string,"x":number,"z":number,"width":number,"depth":number,"height":number,"rotationY":number}]}',
].join('\n');

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function toNumber(value: unknown, fallback: number) {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function roundQuarter(value: number) {
  return Math.round(value * 4) / 4;
}

function normalizeAngle(value: unknown) {
  let angle = toNumber(value, 0) % 360;
  if (angle > 180) angle -= 360;
  if (angle < -180) angle += 360;
  return roundQuarter(angle);
}

function cleanZoneCode(value: unknown) {
  const zone = String(value || 'A')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return zone || 'A';
}

function parseItemType(value: unknown): AnalyzedItemType | null {
  return ITEM_TYPES.includes(value as AnalyzedItemType) ? (value as AnalyzedItemType) : null;
}

function footprint(width: number, depth: number, rotationY = 0) {
  const rad = (rotationY * Math.PI) / 180;
  const cos = Math.abs(Math.cos(rad));
  const sin = Math.abs(Math.sin(rad));
  return {
    width: width * cos + depth * sin,
    depth: width * sin + depth * cos,
  };
}

function clampItemToWarehouse(
  item: AnalyzedItem,
  warehouse: WarehouseAnalysis['warehouse'],
): AnalyzedItem {
  const box = footprint(item.width, item.depth, item.rotationY);
  const maxX = Math.max(0, warehouse.width / 2 - box.width / 2);
  const maxZ = Math.max(0, warehouse.depth / 2 - box.depth / 2);
  return {
    ...item,
    x: roundQuarter(clamp(item.x, -maxX, maxX)),
    z: roundQuarter(clamp(item.z, -maxZ, maxZ)),
  };
}

function overlaps(a: AnalyzedItem, b: AnalyzedItem) {
  const fa = footprint(a.width, a.depth, a.rotationY);
  const fb = footprint(b.width, b.depth, b.rotationY);
  const padding = 0.1;
  return (
    Math.abs(a.x - b.x) * 2 < fa.width + fb.width + padding &&
    Math.abs(a.z - b.z) * 2 < fa.depth + fb.depth + padding
  );
}

function resolveOverlap(
  item: AnalyzedItem,
  placed: AnalyzedItem[],
  warehouse: WarehouseAnalysis['warehouse'],
): AnalyzedItem {
  const clamped = clampItemToWarehouse(item, warehouse);
  if (!placed.some((entry) => overlaps(entry, clamped))) return clamped;

  const step = 0.5;
  for (let ring = 1; ring <= 18; ring += 1) {
    for (let dz = -ring; dz <= ring; dz += 1) {
      for (let dx = -ring; dx <= ring; dx += 1) {
        if (Math.abs(dx) !== ring && Math.abs(dz) !== ring) continue;
        const candidate = clampItemToWarehouse(
          {
            ...clamped,
            x: clamped.x + dx * step,
            z: clamped.z + dz * step,
          },
          warehouse,
        );
        if (!placed.some((entry) => overlaps(entry, candidate))) return candidate;
      }
    }
  }

  return clamped;
}

function normalizeWarehouse(raw: unknown): WarehouseAnalysis['warehouse'] {
  const warehouse = isRecord(raw) ? raw : {};
  return {
    width: roundQuarter(clamp(toNumber(warehouse.width, WAREHOUSE_DEFAULT.width), 4, 200)),
    depth: roundQuarter(clamp(toNumber(warehouse.depth, WAREHOUSE_DEFAULT.depth), 4, 200)),
    height: roundQuarter(clamp(toNumber(warehouse.height, WAREHOUSE_DEFAULT.height), 2, 30)),
  };
}

function normalizeItems(raw: unknown, warehouse: WarehouseAnalysis['warehouse']) {
  if (!Array.isArray(raw)) return [];

  const placed: AnalyzedItem[] = [];
  for (const rawItem of raw.slice(0, MAX_ITEMS)) {
    if (!isRecord(rawItem)) continue;
    const type = parseItemType(rawItem.type);
    if (!type) continue;

    const defaults = DEFAULT_ITEM_SIZE[type];
    const item = resolveOverlap(
      {
        type,
        zoneCode: cleanZoneCode(rawItem.zoneCode),
        x: roundQuarter(toNumber(rawItem.x, 0)),
        z: roundQuarter(toNumber(rawItem.z, 0)),
        width: roundQuarter(clamp(toNumber(rawItem.width, defaults.width), 0.1, 80)),
        depth: roundQuarter(clamp(toNumber(rawItem.depth, defaults.depth), 0.1, 80)),
        height: roundQuarter(clamp(toNumber(rawItem.height, defaults.height), 0.05, 30)),
        rotationY: normalizeAngle(rawItem.rotationY),
      },
      placed,
      warehouse,
    );
    placed.push(item);
  }
  return placed;
}

function parseJsonObject(text: string) {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    const parsed = JSON.parse(text.slice(start, end + 1));
    return isRecord(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function normalizeAnalysis(raw: unknown): WarehouseAnalysis {
  const record = isRecord(raw) ? raw : {};
  const warehouse = normalizeWarehouse(record.warehouse);
  return {
    warehouse,
    items: normalizeItems(record.items, warehouse),
  };
}

function stripDataUrlPrefix(base64: string) {
  return base64.includes(',') ? (base64.split(',').pop() ?? '').trim() : base64.trim();
}

function normalizeInputImages(input: {
  imageBase64?: string;
  mediaType?: WarehouseImageMediaType;
  images?: WarehouseImageSource[];
}) {
  const images =
    input.images?.length && Array.isArray(input.images)
      ? input.images
      : input.imageBase64 && input.mediaType
        ? [{ imageBase64: input.imageBase64, mediaType: input.mediaType }]
        : [];

  const normalized = images.slice(0, MAX_IMAGES).map((image, index) => ({
    imageBase64: stripDataUrlPrefix(image.imageBase64),
    mediaType: image.mediaType,
    name: image.name?.trim() || `image-${index + 1}`,
  }));

  if (!normalized.length) throw new Error('هیچ تصویری برای تحلیل انبار ارسال نشده است.');
  return normalized;
}

/** Analyze a base64 image into a structured, precise warehouse layout via gpt-5.5. */
export async function analyzeWarehouseImage(input: {
  imageBase64?: string;
  mediaType?: WarehouseImageMediaType;
  images?: WarehouseImageSource[];
  warehouseCode?: string;
}): Promise<WarehouseAnalysis> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error('OPENAI_API_KEY برای تحلیل تصویر انبار تنظیم نشده است.');

  const client = new OpenAI({ apiKey });
  const images = normalizeInputImages(input);
  const imageContent = images.flatMap((image, index) => [
    {
      type: 'text' as const,
      text: `تصویر ${index + 1}${image.name ? ` (${image.name})` : ''}: این تصویر را با تصاویر دیگر تطبیق بده و فقط در چیدمان نهایی واحد لحاظ کن.`,
    },
    {
      type: 'image_url' as const,
      image_url: { url: `data:${image.mediaType};base64,${image.imageBase64}` },
    },
  ]);

  const response = await client.chat.completions.create({
    model: MODEL,
    response_format: { type: 'json_object' },
    // The parser keeps at most MAX_ITEMS layout entries; budget for that many
    // plus the surrounding envelope so a rambling response can't bill beyond it.
    max_completion_tokens: 16000,
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      {
        role: 'user',
        content: [
          {
            type: 'text',
            text: [
              `کد سالن: ${input.warehouseCode || 'MAIN'}`,
              `تعداد تصاویر ورودی: ${images.length}`,
              'همه تصاویر انبار را با دقت بالا و به‌صورت ترکیبی تحلیل کن.',
              'مرزها، راهروها، قفسه‌ها، رگال‌ها، ستون‌ها، دیوارها، داک‌ها و پالت‌ها را به اجزای مستقل تبدیل کن.',
              'از همه زاویه‌ها برای ساخت یک چیدمان نهایی واحد استفاده کن و آیتم تکراری نساز.',
            ].join('\n'),
          },
          ...imageContent,
        ],
      },
    ],
  });

  const raw = response.choices?.[0]?.message?.content?.trim();
  if (!raw) throw new Error('پاسخ خالی از مدل دریافت شد.');

  const parsed = parseJsonObject(raw);
  if (!parsed) throw new Error('خروجی JSON معتبر از مدل دریافت نشد.');

  const analysis = normalizeAnalysis(parsed);
  if (analysis.items.length === 0) {
    throw new Error('هیچ جزء قابل استفاده‌ای در تصویر انبار تشخیص داده نشد.');
  }
  return analysis;
}
