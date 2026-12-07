import { type AttributeDef, type ColorValue } from '@/models/catalog/ProductType';

export function normalizeColorLookup(input: unknown): string {
  return String(input ?? '')
    .normalize('NFKC')
    .trim()
    .toLocaleLowerCase('fa-IR')
    .replace(/[يى]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[\u200c\u200d\u200f\u0640]/g, '')
    .replace(/ه‌ای/g, 'ه ای')
    .replace(/ه‌?ای/g, 'ه ای')
    .replace(/[إأآ]/g, 'ا')
    .replace(/[ۀة]/g, 'ه')
    .replace(/[،,؛;|/]+/g, ' ')
    .replace(/[()\[\]{}]+/g, ' ')
    .replace(/[\s_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function colorKeyFromName(input: string): string {
  const transliterations: Record<string, string> = {
    مشکی: 'meshki',
    سفید: 'sefid',
    قرمز: 'ghermez',
    آبی: 'abi',
    سبز: 'sabz',
    زرد: 'zard',
    صورتی: 'surati',
    بنفش: 'banafshe',
    نارنجی: 'narenji',
    قهوه: 'ghahvei',
    ای: 'i',
    طوسی: 'toosi',
    خاکستری: 'khakestari',
    کرم: 'kerem',
    طلایی: 'talayi',
    نقره: 'noghrei',
    ذغالی: 'zoghali',
    تیره: 'tireh',
    روشن: 'roshan',
    کاربنی: 'karboni',
  };
  const value = normalizeColorLookup(input);
  const ascii = value
    .split(' ')
    .map((part) => transliterations[part] ?? part)
    .join('-')
    .normalize('NFKD')
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 90);
  if (ascii) return `color-${ascii}`;
  let hash = 0;
  for (const char of value) hash = (hash * 31 + char.charCodeAt(0)) | 0;
  return `color-${Math.abs(hash)}`;
}

function deterministicHex(input: string): string {
  let hash = 0;
  for (const char of normalizeColorLookup(input)) hash = (hash * 31 + char.charCodeAt(0)) | 0;
  return `#${(hash >>> 0).toString(16).padStart(6, '0').slice(-6).toUpperCase()}`;
}

function colorInputName(input: unknown): string {
  if (typeof input === 'object' && input !== null) {
    const value = input as Partial<ColorValue>;
    return String(value.name ?? value.rtlName ?? value.key ?? '').trim();
  }
  return String(input ?? '').trim();
}

function colorText(input: unknown): string {
  if (typeof input === 'object' && input !== null) {
    const value = input as Record<string, unknown>;
    for (const candidate of [value.name, value.rtlName, value.key, value.value, value.title]) {
      if (typeof candidate === 'string' && candidate.trim()) return candidate.trim();
    }
    return '';
  }
  return String(input ?? '').trim();
}

const commonEnglishColorAliases: Record<string, string> = {
  black: 'مشکی',
  white: 'سفید',
  red: 'قرمز',
  blue: 'آبی',
  green: 'سبز',
  yellow: 'زرد',
  pink: 'صورتی',
  purple: 'بنفش',
  orange: 'نارنجی',
  brown: 'قهوه ای',
  beige: 'کرم',
  gold: 'طلایی',
  silver: 'نقره ای',
  gray: 'طوسی',
  grey: 'طوسی',
};

const compoundColorNames: Record<string, string> = {
  'سبز فلورسنت': 'سبز فلورسنت',
  'سبز آبی روشن': 'سبز آبی روشن',
  'آبی نفتی': 'آبی نفتی',
  'آبی کاربنی': 'آبی کاربنی',
  'ذغالی طوسی تیره': 'ذغالی، طوسی تیره',
  'قهوه ای': 'قهوه‌ای',
  'نقره ای': 'نقره‌ای',
};

function colorIdentity(value: Partial<ColorValue>): string {
  const candidates = [value.key, value.name, value.rtlName, ...(value.aliases ?? [])]
    .filter((item): item is string => typeof item === 'string')
    .map(normalizeColorLookup)
    .filter(Boolean);
  for (const candidate of candidates) {
    const localized = commonEnglishColorAliases[candidate];
    if (localized) return normalizeColorLookup(localized);
  }
  return candidates[0] ?? '';
}

const commonColorHexes: Record<string, string> = {
  black: '#000000',
  white: '#FFFFFF',
  red: '#D32F2F',
  blue: '#1976D2',
  green: '#388E3C',
  yellow: '#FBC02D',
  pink: '#E91E63',
  purple: '#7B1FA2',
  orange: '#F57C00',
  brown: '#6D4C41',
  beige: '#F5F0E1',
  gold: '#D4AF37',
  silver: '#C0C0C0',
  gray: '#808080',
  grey: '#808080',
  مشکی: '#000000',
  سفید: '#FFFFFF',
  قرمز: '#D32F2F',
  آبی: '#1976D2',
  سبز: '#388E3C',
  زرد: '#FBC02D',
  صورتی: '#E91E63',
  بنفش: '#7B1FA2',
  نارنجی: '#F57C00',
  قهوه: '#6D4C41',
  'قهوه ای': '#6D4C41',
  کرم: '#F5F0E1',
  طلایی: '#D4AF37',
  نقره: '#C0C0C0',
  'نقره ای': '#C0C0C0',
  طوسی: '#808080',
  خاکستری: '#808080',
  آجری: '#B22222',
  خاکی: '#C3B091',
  'سبز آبی': '#2E8B8B',
  سرمه: '#1A237E',
  'آبی کاربنی': '#0047AB',
  'سبز فلورسنت': '#7CFC00',
  'سبز آبی روشن': '#66CDAA',
  'آبی نفتی': '#005F73',
  'ذغالی طوسی تیره': '#4A4A4A',
};

/** Returns a vetted fallback swatch for known names, never for technical keys. */
export function colorHexForName(input: unknown): string | undefined {
  const raw = normalizeColorLookup(colorText(input));
  if (!raw || raw.startsWith('color ')) return undefined;
  const value = colorText(input);
  if (/^#[0-9a-f]{3,8}$/i.test(value)) return value.toUpperCase();
  if (commonColorHexes[raw]) return commonColorHexes[raw];
  return Object.entries(commonColorHexes).find(([name]) => normalizeColorLookup(name) === raw)?.[1];
}

/** User-facing label for legacy/imported keys when no catalog value is available. */
export function localizedColorName(input: unknown): string {
  const value = colorText(input);
  const raw = normalizeColorLookup(value);
  if (!raw || raw.startsWith('color ')) return '';
  const alias = commonEnglishColorAliases[raw];
  return (
    compoundColorNames[raw] ??
    (alias ? (compoundColorNames[normalizeColorLookup(alias)] ?? alias) : value)
  );
}

export function displayColorName(...inputs: unknown[]): string {
  for (const input of inputs) {
    const label = localizedColorName(input);
    if (label) return label;
  }
  return '';
}

function normalizeColorSwatches(value: ColorValue): string[] {
  const swatches = Array.isArray(value.swatches)
    ? value.swatches
        .filter((swatch): swatch is string => typeof swatch === 'string')
        .map((swatch) => swatch.trim())
        .filter((swatch) => /^#[0-9a-f]{3,6}$/i.test(swatch))
        .map((swatch) => {
          const upper = swatch.toUpperCase();
          return upper.length === 4
            ? `#${upper
                .slice(1)
                .split('')
                .map((char) => char + char)
                .join('')}`
            : upper;
        })
    : [];
  return Array.from(new Set(swatches)).slice(0, 6);
}

/**
 * Repairs legacy/imported color catalogs before Zod or Mongoose validation.
 * Color keys are the identity, so duplicate keys are merged rather than
 * renamed. This keeps existing variant references valid and preserves aliases.
 */
export function repairColorAttribute(attribute: AttributeDef & { values: ColorValue[] }): {
  attribute: AttributeDef & { values: ColorValue[] };
  changed: boolean;
} {
  const repaired: ColorValue[] = [];
  const byIdentity = new Map<string, ColorValue>();
  let changed = false;

  for (const raw of attribute.values) {
    const name = String(raw.name ?? raw.rtlName ?? raw.key ?? '').trim();
    const key =
      String(raw.key ?? '')
        .trim()
        .toLowerCase() || colorKeyFromName(name);
    const swatches = normalizeColorSwatches(raw);
    const canonicalSwatch = colorHexForName(name || key);
    const repairedSwatches = canonicalSwatch
      ? [canonicalSwatch]
      : swatches.length
        ? swatches
        : [deterministicHex(name || key)];
    const normalized: ColorValue = {
      ...raw,
      key,
      name: name || key,
      // Known names use the catalog's vetted HEX even when an old import stored
      // a syntactically valid but visually incorrect swatch.
      swatches: repairedSwatches,
      aliases: raw.aliases ? [...raw.aliases] : undefined,
      active: raw.active !== false,
    };
    const identity = colorIdentity(normalized) || normalizeColorLookup(normalized.name);
    const existing = byIdentity.get(identity);
    if (!existing) {
      byIdentity.set(identity, normalized);
      repaired.push(normalized);
      if (
        raw.key !== normalized.key ||
        raw.name !== normalized.name ||
        JSON.stringify(raw.swatches) !== JSON.stringify(normalized.swatches)
      )
        changed = true;
      continue;
    }

    const aliases = new Set(
      [
        ...(existing.aliases ?? []),
        ...(normalized.aliases ?? []),
        existing.name,
        normalized.name,
        ...(existing.rtlName ? [existing.rtlName] : []),
        ...(normalized.rtlName ? [normalized.rtlName] : []),
      ].filter(Boolean),
    );
    existing.aliases = Array.from(aliases).filter((alias) => alias !== existing.name);
    existing.swatches = Array.from(new Set([...existing.swatches, ...normalized.swatches])).slice(
      0,
      6,
    );
    existing.active = existing.active || normalized.active;
    changed = true;
  }

  if (repaired.length !== attribute.values.length) changed = true;
  return { attribute: { ...attribute, values: repaired }, changed };
}

/**
 * Makes imported marketplace values safe before the dynamic product schema runs.
 * The product type remains the source of truth; only genuinely new values are
 * appended, while spelling/Unicode variants resolve to the existing value.
 */
export function ensureColorValuesForInputs(
  attribute: AttributeDef & { values: ColorValue[] },
  inputs: unknown[],
): { attribute: AttributeDef & { values: ColorValue[] }; added: ColorValue[]; changed: boolean } {
  const repaired = repairColorAttribute(attribute);
  const values: ColorValue[] = repaired.attribute.values.map((value) => ({
    ...value,
    swatches: [...value.swatches],
    aliases: value.aliases ? [...value.aliases] : undefined,
  }));
  const known = new Map<string, ColorValue>();
  for (const value of values) {
    [value.key, value.name, value.rtlName, ...(value.aliases ?? [])]
      .map(normalizeColorLookup)
      .filter(Boolean)
      .forEach((token) => known.set(token, value));
  }
  const added: ColorValue[] = [];
  for (const input of inputs) {
    const name = colorInputName(input);
    const token = normalizeColorLookup(name);
    if (!token || known.has(token)) continue;
    // Digikala occasionally returns both spellings in one label, for example
    // «قهوه‌ای, قهوه ای». If all segments point to the same existing colour,
    // preserve the full label as an alias instead of creating a fake compound
    // colour with another key.
    const segmentMatches = name
      .split(/[،,؛;|/]+/)
      .map((part) => known.get(normalizeColorLookup(part)))
      .filter((value): value is ColorValue => Boolean(value));
    if (
      segmentMatches.length > 0 &&
      segmentMatches.every((value) => value.key === segmentMatches[0].key)
    ) {
      const canonical = segmentMatches[0];
      canonical.aliases = Array.from(new Set([...(canonical.aliases ?? []), name]));
      known.set(token, canonical);
      repaired.changed = true;
      continue;
    }
    const rawSwatches =
      typeof input === 'object' && input !== null
        ? (input as Partial<ColorValue>).swatches
        : undefined;
    const swatches =
      Array.isArray(rawSwatches) &&
      rawSwatches.some((swatch) => /^#[0-9a-f]{3,6}$/i.test(String(swatch)))
        ? rawSwatches
            .filter(
              (swatch): swatch is string =>
                typeof swatch === 'string' && /^#[0-9a-f]{3,6}$/i.test(swatch),
            )
            .map((swatch) => {
              const clean = swatch.toUpperCase();
              return clean.length === 4
                ? `#${clean
                    .slice(1)
                    .split('')
                    .map((char) => char + char)
                    .join('')}`
                : clean;
            })
        : [colorHexForName(name) ?? deterministicHex(name)];
    const value: ColorValue = {
      key: colorKeyFromName(name),
      name,
      rtlName: name,
      swatches,
      active: true,
    };
    while (values.some((existing) => existing.key === value.key))
      value.key = `${value.key}-${values.length}`;
    values.push(value);
    added.push(value);
    known.set(token, value);
  }
  return {
    attribute: { ...repaired.attribute, values },
    added,
    changed: repaired.changed || added.length > 0,
  };
}

export function findColorAttribute(
  defs: AttributeDef[],
): (AttributeDef & { values: ColorValue[] }) | undefined {
  return defs.find((attr): attr is AttributeDef & { values: ColorValue[] } => {
    return attr.kind === 'color' && Array.isArray(attr.values) && attr.values.length > 0;
  });
}

export function buildColorMap(
  attribute: AttributeDef & { values: ColorValue[] },
): Map<string, ColorValue> {
  const map = new Map<string, ColorValue>();
  attribute.values.forEach((value) => {
    // Older AI/import records may contain a partial color object. Do not let
    // one malformed option crash the whole product import before validation.
    const key = typeof value?.key === 'string' ? value.key.trim() : '';
    const name = typeof value?.name === 'string' ? value.name.trim() : '';
    if (!key && !name) return;
    if (key) {
      map.set(key.toLowerCase(), value);
      map.set(normalizeColorLookup(key), value);
    }
    if (name) {
      map.set(name.toLowerCase(), value);
      map.set(normalizeColorLookup(name), value);
    }
    const slug = name ? slugifyColorName(name) : '';
    if (slug) {
      map.set(slug, value);
    }
    if (Array.isArray(value.aliases)) {
      value.aliases.forEach((alias) => {
        const trimmed = typeof alias === 'string' ? alias.trim().toLowerCase() : '';
        if (trimmed) {
          map.set(trimmed, value);
          map.set(normalizeColorLookup(alias), value);
          const aliasSlug = slugifyColorName(alias);
          if (aliasSlug) {
            map.set(aliasSlug, value);
          }
        }
      });
    }
  });
  return map;
}

export function slugifyColorName(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-');
}

export type CanonicalColorResult = {
  value: ColorValue;
  colorKey: string;
  colorName: string;
  colorSwatches: string[];
  colorFamily?: string;
};

export function canonicalizeColorInput(
  input: unknown,
  attribute: AttributeDef & { values: ColorValue[] },
  map: Map<string, ColorValue>,
  variantSku: string,
): CanonicalColorResult | null {
  if (input === undefined || input === null) {
    return null;
  }

  let key: string | undefined;
  if (typeof input === 'string') {
    key = input.trim();
  } else if (typeof input === 'object') {
    const value = input as Partial<ColorValue>;
    if (typeof value.key === 'string') {
      key = value.key.trim();
    }
  }

  if (!key) {
    throw new Error(`Variant ${variantSku}: invalid color value for attribute ${attribute.key}`);
  }

  // Prefer the localized catalog value for common English imports even when a
  // legacy record with the raw English key also exists. Otherwise imported
  // `black`/`brown` values can win the lookup and leak into the admin UI.
  const localizedAlias = commonEnglishColorAliases[normalizeColorLookup(key)];
  let canonical = localizedAlias ? map.get(normalizeColorLookup(localizedAlias)) : undefined;
  canonical ??= map.get(key.toLowerCase());
  if (!canonical) {
    canonical = map.get(slugifyColorName(key));
  }
  if (!canonical) {
    canonical = map.get(normalizeColorLookup(key));
  }
  if (!canonical) {
    throw new Error(
      `Variant ${variantSku}: color key ${key} is not defined for attribute ${attribute.key}`,
    );
  }
  if (canonical.active === false) {
    throw new Error(`Variant ${variantSku}: color ${canonical.key} is inactive`);
  }

  const cloned: ColorValue = {
    ...canonical,
    swatches: [...canonical.swatches],
    aliases: canonical.aliases ? [...canonical.aliases] : undefined,
  };

  return {
    value: cloned,
    colorKey: canonical.key,
    colorName: canonical.name,
    colorSwatches: [...canonical.swatches],
    colorFamily: canonical.family ?? (canonical.swatches.length > 1 ? 'multi' : undefined),
  };
}
