import ProductModel from '@/models/catalog/Product';
import ProductTypeModel, { type ColorValue } from '@/models/catalog/ProductType';
import { buildColorMap, findColorAttribute } from '@/services/catalog/product-color';
import { connectMongoose } from '@/lib/mongoose';

const normalize = (value: unknown) =>
  String(value ?? '')
    .trim()
    .toLowerCase();
const COLOR_FA: Record<string, string> = {
  black: 'مشکی',
  white: 'سفید',
  red: 'قرمز',
  blue: 'آبی',
  green: 'سبز',
  yellow: 'زرد',
  orange: 'نارنجی',
  pink: 'صورتی',
  purple: 'بنفش',
  brown: 'قهوه‌ای',
  grey: 'طوسی',
  gray: 'طوسی',
  beige: 'بژ',
  cream: 'کرم',
  navy: 'سرمه‌ای',
  'navy-blue': 'آبی نفتی',
  navyblue: 'آبی نفتی',
  gold: 'طلایی',
  silver: 'نقره‌ای',
  asali: 'عسلی',
  olive: 'زیتونی',
  kalabasi: 'کالباسی',
  multi: 'چندرنگ',
  shiri: 'شیری',
  'black-and-white': 'مشکی-سفید',
  'white-blue': 'سفید-آبی',
  'white-gray': 'سفید-طوسی',
  'white-yellow': 'سفید-زرد',
  'white-red': 'سفید-قرمز',
  yasi: 'یاسی',
  noghrei: 'نقره‌ای',
  burgundy: 'شرابی',
  copper: 'مسی',
  coral: 'مرجانی',
  coffee: 'قهوه‌ای',
  'brown-tire': 'قهوه‌ای',
  'brown-roshan': 'قهوه‌ای روشن',
  'light-cream': 'کرم روشن',
  'pale-pink': 'صورتی روشن',
  khaki: 'خاکی',
  graydark: 'طوسی تیره',
  'black-cream': 'مشکی-کرم',
  'light-brown': 'قهوه‌ای روشن',
  'dark-green': 'سبز تیره',
  kalbasi: 'کالباسی',
  'pink-light': 'صورتی روشن',
  talaei: 'طلایی',
  'lilac-purple': 'یاسی-بنفش',
  eshterah: 'اشتری',
  turquoise: 'فیروزه‌ای',
  teal: 'سبز آبی',
  magenta: 'ارغوانی',
  mustard: 'خردلی',
  'light-blue': 'آبی روشن',
  'dark-brown': 'قهوه‌ای تیره',
  charcoal: 'زغالی',
  khakestari: 'خاکستری',
  nescafe: 'نسکافه‌ای',
  ajri: 'آجری',
  jade: 'یشمی',
  tan: 'برنزه',
};
const faColor = (value: unknown) => COLOR_FA[normalize(value)] ?? String(value ?? '').trim();

function findCanonical(value: unknown, colors: ColorValue[], lookup: Map<string, ColorValue>) {
  const candidates = new Set<string>();
  if (typeof value === 'string') candidates.add(normalize(value));
  if (value && typeof value === 'object') {
    const input = value as Partial<ColorValue>;
    [input.key, input.name, input.rtlName].forEach((item) => {
      if (item) candidates.add(normalize(item));
    });
  }
  for (const candidate of candidates) {
    const match = lookup.get(candidate);
    if (match) return match;
  }
  return undefined;
}

async function main() {
  await connectMongoose();
  const types = await ProductTypeModel.find();
  const typeMaps = new Map<
    string,
    { key: string; colors: ColorValue[]; lookup: Map<string, ColorValue> }
  >();
  for (const type of types) {
    const attribute = findColorAttribute(type.attributes as any);
    if (attribute) {
      let typeChanged = false;
      for (const color of attribute.values) {
        const nextName = faColor(color.name || color.key);
        if (nextName && /^[A-Za-z -]+$/.test(color.name ?? '') && nextName !== color.name) {
          color.name = nextName;
          color.rtlName = nextName;
          typeChanged = true;
        }
      }
      if (typeChanged) {
        type.markModified('attributes');
        await type.save();
      }
      typeMaps.set(String(type._id), {
        key: attribute.key,
        colors: attribute.values,
        lookup: buildColorMap(attribute),
      });
    }
  }

  let scanned = 0;
  let updated = 0;
  let repaired = 0;
  let ambiguous = 0;
  const cursor = ProductModel.find({ productTypeId: { $in: [...typeMaps.keys()] } }).cursor();
  for await (const product of cursor) {
    scanned += 1;
    const map = typeMaps.get(String(product.productTypeId));
    if (!map) continue;
    let changed = false;
    const keys = new Set<string>();
    const families = new Set<string>();
    for (const variant of product.variants ?? []) {
      const entry = variant.attributeValues?.find(
        (item) => item.key === map.key || item.key === 'color',
      );
      if (!entry) continue;
      const canonical = findCanonical(entry.value, map.colors, map.lookup);
      if (!canonical) {
        ambiguous += 1;
        continue;
      }
      const next = {
        ...canonical,
        swatches: [...canonical.swatches],
        aliases: canonical.aliases ? [...canonical.aliases] : undefined,
      };
      if (JSON.stringify(entry.value) !== JSON.stringify(next) || entry.key !== map.key) {
        entry.key = map.key;
        entry.value = next;
        changed = true;
        repaired += 1;
      }
      variant.colorKey = canonical.key;
      variant.colorName = canonical.name;
      variant.colorSwatches = [...canonical.swatches];
      variant.colorFamily =
        canonical.family ?? (canonical.swatches.length > 1 ? 'multi' : undefined);
      keys.add(canonical.key);
      if (variant.colorFamily) families.add(variant.colorFamily);
    }
    const attrs =
      product.attrs instanceof Map
        ? Object.fromEntries(product.attrs.entries())
        : { ...(product.attrs as any) };
    const nextKeys = [...keys].sort();
    const nextFamilies = [...families].sort();
    if (JSON.stringify(attrs[map.key] ?? []) !== JSON.stringify(nextKeys)) {
      attrs[map.key] = nextKeys;
      changed = true;
    }
    if (JSON.stringify(attrs[`${map.key}Family`] ?? []) !== JSON.stringify(nextFamilies)) {
      attrs[`${map.key}Family`] = nextFamilies;
      changed = true;
    }
    if (changed) {
      product.set('attrs', attrs);
      product.markModified('variants');
      await product.save();
      updated += 1;
    }
  }
  console.log(JSON.stringify({ scanned, updated, repaired, ambiguous }, null, 2));
  process.exit(0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
