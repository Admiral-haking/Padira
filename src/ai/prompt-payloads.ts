/**
 * Shrink the JSON blobs we hand to the LLM down to the fields it actually reads.
 *
 * Every admin AI flow used to interpolate raw API/DB documents straight into the
 * prompt — full Digikala items, full category rows, full product types with hex
 * swatches. The model never uses most of those fields, but we pay input tokens
 * for all of them on every call (and on every turn of a multi-turn chat, where
 * the system prompt is resent each time).
 *
 * Each helper here returns the smallest shape that still lets the model do its
 * job. Keep them lossless with respect to the prompt's stated rules: if a rule
 * references a field, that field must survive compaction.
 */

export interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

/**
 * Bound the conversation history a client may replay into a completion.
 *
 * The admin assistants accept `history` straight from the browser and forward the
 * last few turns. Nothing capped the size of a turn, so one long assistant reply
 * (a dashboard dump, a pasted report) was re-billed on every subsequent message.
 * Older turns are trimmed harder than recent ones: they matter less, and the tail
 * is what the model is actually answering.
 */
export function clampChatHistory(
  history: ChatTurn[] | undefined,
  { turns = 8, maxChars = 1500, maxOlderChars = 500 } = {},
): ChatTurn[] {
  const recent = (history ?? []).slice(-turns);
  const lastTwo = recent.length - 2;
  return recent
    .map((turn, index) => ({
      role: turn.role,
      content: String(turn.content ?? '')
        .trim()
        .slice(0, index >= lastTwo ? maxChars : maxOlderChars),
    }))
    .filter((turn) => turn.content.length > 0);
}

/** Category as the prompt needs it: an id to return, and a path to reason over. */
export interface PromptCategory {
  id: string;
  path: string;
}

/**
 * Categories for the "pick the matching category ids" task. `name` is dropped
 * because it is always the last segment of `path`, and every presentation field
 * (slug, depth, imageId, productTypeName, counters, timestamps) is irrelevant to
 * the choice. Inactive categories are removed outright — assigning a product to
 * one is never a valid answer, so listing them only invites a wrong id.
 */
export function compactCategoriesForPrompt(categories: unknown): PromptCategory[] {
  if (!Array.isArray(categories)) return [];
  const seen = new Set<string>();
  const out: PromptCategory[] = [];
  for (const raw of categories) {
    const item = raw as Record<string, unknown>;
    if (item?.isActive === false) continue;
    const id = String(item?.id ?? item?._id ?? '').trim();
    if (!/^[0-9a-fA-F]{24}$/.test(id) || seen.has(id)) continue;
    const path = String(item?.path ?? item?.name ?? '').trim();
    if (!path) continue;
    seen.add(id);
    out.push({ id, path });
  }
  return out;
}

/** One attribute definition, reduced to what drives value selection. */
export interface PromptAttribute {
  key: string;
  label: string;
  kind: string;
  variant?: true;
  required?: true;
  unit?: string;
  /** Allowed values as `key` (or `key=نام` when the Persian name differs). */
  values?: string[];
}

export interface PromptProductType {
  id?: string;
  name: string;
  attributes: PromptAttribute[];
}

/**
 * Product type reduced to the attribute contract. The big saving is on `color`
 * attributes: each colour carries up to six hex swatches plus family/rtlName/
 * aliases/active, none of which the model needs — it only has to map a Persian
 * colour name onto the stored `key`, so we keep exactly `key=name`.
 *
 * `filterable`/`searchable` are storefront concerns, and `false` flags are
 * omitted entirely rather than serialised, since absence already means false.
 */
export function compactProductTypeForPrompt(productType: unknown): PromptProductType | null {
  const type = parseMaybeJson(productType);
  if (!type) return null;

  const attributes = Array.isArray(type.attributes) ? type.attributes : [];
  return {
    id: String(type.id ?? type._id ?? '').trim() || undefined,
    name: String(type.name ?? '').trim(),
    attributes: attributes
      .map((attr: Record<string, any>): PromptAttribute | null => {
        const key = String(attr?.key ?? '').trim();
        if (!key) return null;
        const values = compactAttributeValues(attr);
        return {
          key,
          label: String(attr?.label ?? '').trim(),
          kind: String(attr?.kind ?? 'text').trim(),
          ...(attr?.variant ? { variant: true as const } : {}),
          ...(attr?.required ? { required: true as const } : {}),
          ...(attr?.unit ? { unit: String(attr.unit).trim() } : {}),
          ...(values.length ? { values } : {}),
        };
      })
      .filter((attr): attr is PromptAttribute => attr !== null),
  };
}

/**
 * Allowed values for an attribute, from either shape the codebase uses:
 * `enumValues: string[]`, the admin form's newline-delimited `enumValuesText`,
 * or `values: ColorValue[]`. Colours collapse to `key=name` so the model can
 * match a Persian colour and return the key the schema expects.
 */
function compactAttributeValues(attr: Record<string, any>): string[] {
  const colors = Array.isArray(attr?.values) ? attr.values : [];
  if (colors.length) {
    return colors
      .filter((color: Record<string, any>) => color?.active !== false)
      .map((color: Record<string, any>) => {
        const key = String(color?.key ?? '').trim();
        const name = String(color?.name ?? '').trim();
        if (!key) return '';
        const aliases = Array.isArray(color?.aliases)
          ? color.aliases.map((alias: unknown) => String(alias).trim()).filter(Boolean)
          : [];
        const labels = [name, ...aliases].filter(
          (label, index, values) => label && values.indexOf(label) === index,
        );
        return labels.length ? `${key}=${labels.join('|')}` : key;
      })
      .filter(Boolean);
  }

  if (Array.isArray(attr?.enumValues)) {
    return attr.enumValues.map((value: unknown) => String(value).trim()).filter(Boolean);
  }

  return String(attr?.enumValuesText ?? '')
    .split('\n')
    .map((value) => value.trim())
    .filter(Boolean);
}

/** Digikala product reduced to the fields the conversion rules actually cite. */
export interface PromptDigikalaProduct {
  product_id: number | string;
  title_fa?: string;
  title_en?: string;
  brand_title_fa?: string;
  brand_title_en?: string;
  main_category_title?: string;
  category_path?: string;
  status?: string;
  weight?: number;
  dimensions?: string;
  image_src?: string;
  attributes?: Array<{ title: string; values: string[] }>;
}

/**
 * Strip a Digikala list item to the conversion inputs. Everything dropped here
 * is either marketplace bookkeeping the schema never maps (`moderation_status`,
 * `importEligibility`, `matchedProduct`, `isMatch`, `demand_count`, `fake`,
 * `is_owner`, `site`, `adverge_url`, `tags`) or duplicated elsewhere in the
 * prompt (`variants_count`, `product_url`).
 *
 * `main_category_title` arrives as a `Record<string, string>` map; the prompt's
 * category-selection step reads it as text, so it is flattened to a `>` path.
 */
export function compactDigikalaProduct(product: unknown): PromptDigikalaProduct | null {
  const raw = parseMaybeJson(product);
  if (!raw) return null;

  const dimension = (raw.product_dimension ?? {}) as Record<string, number>;
  const weight = Number(dimension.weight) || 0;
  const { width, length, height } = dimension;
  const hasSize = [width, length, height].some((value) => Number(value) > 0);
  const rawAttributes =
    raw.attributes ?? raw.product_attributes ?? raw.specifications ?? raw.attribute_values;
  const attributes = Array.isArray(rawAttributes)
    ? rawAttributes
        .map((attribute: any) => ({
          title: text(attribute?.title ?? attribute?.name ?? attribute?.label ?? attribute?.key),
          values: (Array.isArray(attribute?.values)
            ? attribute.values
            : [attribute?.value ?? attribute?.values]
          )
            .flatMap((value: any) =>
              typeof value === 'object'
                ? [value?.titleFa, value?.title_fa, value?.name, value?.value]
                : [value],
            )
            .map((value: unknown) => text(value))
            .filter(Boolean),
        }))
        .filter(
          (attribute: { title: string; values: string[] }) =>
            attribute.title && attribute.values.length,
        )
    : undefined;

  return dropEmpty({
    product_id: raw.product_id ?? raw.id ?? '',
    title_fa: text(raw.title_fa ?? raw.title),
    title_en: text(raw.title_en),
    brand_title_fa: text(raw.brand_title_fa ?? raw.brand_title),
    brand_title_en: text(raw.brand_title_en),
    main_category_title: flattenCategoryTitle(raw.main_category_title),
    category_path: text(raw.category_path ?? raw.category_title),
    status: text(raw.status),
    weight: weight > 0 ? weight : undefined,
    dimensions: hasSize ? `${width}x${length}x${height}` : undefined,
    image_src: text(raw.image_src),
    attributes,
  }) as PromptDigikalaProduct;
}

/** Digikala nests the category as `{ "1": "موبایل", "2": "لوازم جانبی" }`. */
function flattenCategoryTitle(value: unknown): string {
  if (typeof value === 'string') return value.trim();
  if (!value || typeof value !== 'object') return '';
  return Object.values(value as Record<string, unknown>)
    .map((part) => String(part ?? '').trim())
    .filter(Boolean)
    .join(' > ');
}

function parseMaybeJson(value: unknown): Record<string, any> | null {
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      return parsed && typeof parsed === 'object' ? parsed : null;
    } catch {
      return null;
    }
  }
  return value && typeof value === 'object' ? (value as Record<string, any>) : null;
}

function text(value: unknown): string {
  return String(value ?? '').trim();
}

/**
 * Drop empty strings/undefined before serialising. `"field": ""` costs tokens
 * and reads to the model as "this is known to be blank" rather than "absent".
 */
function dropEmpty<T extends Record<string, unknown>>(input: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(input).filter(([, value]) => value !== undefined && value !== ''),
  ) as Partial<T>;
}
