import type { AttributeDef } from '@/business/model-access/catalog/ProductType';
import type { ProductTypeOption } from './product-dto-types';
import { COLOR_FAMILY_VALUES, normalizeColorFamily } from '@/catalog/color-family';

function proposedAttributes(input: unknown): AttributeDef[] {
  if (!input || typeof input !== 'object') return [];
  return Array.isArray((input as any).attributes) ? (input as any).attributes : [];
}

const HEX_SWATCH = /^#(?:[A-Fa-f0-9]{3}|[A-Fa-f0-9]{6})$/;
const COLOR_SWATCH_FALLBACKS: Record<string, string> = {
  red: '#EF4444',
  orange: '#F97316',
  yellow: '#EAB308',
  green: '#22C55E',
  blue: '#3B82F6',
  purple: '#A855F7',
  brown: '#92400E',
  black: '#000000',
  white: '#FFFFFF',
  grey: '#6B7280',
  gray: '#6B7280',
};

function mergeColorValues(current: any[] = [], proposed: unknown): any[] {
  const merged = new Map<string, any>();
  const semanticKeys = new Map<string, string>();
  const normalizeToken = (value: unknown) =>
    String(value ?? '')
      .trim()
      .toLocaleLowerCase('fa-IR')
      .replace(/[يى]/g, 'ی')
      .replace(/ك/g, 'ک')
      .replace(/[\u200c\u200e\u200f]/g, '')
      .replace(/[\s_-]+/g, '');
  const semanticTokens = (value: any): string[] =>
    [
      value?.key,
      value?.name,
      value?.rtlName,
      ...(Array.isArray(value?.aliases) ? value.aliases : []),
    ]
      .map(normalizeToken)
      .filter(Boolean);
  for (const value of current) {
    const key = String(value?.key ?? '')
      .trim()
      .toLowerCase();
    if (!key || merged.has(key)) continue;
    if (semanticTokens(value).some((token) => semanticKeys.has(token))) continue;
    merged.set(key, value);
    for (const token of semanticTokens(value)) semanticKeys.set(token, key);
  }
  for (const value of Array.isArray(proposed) ? proposed : []) {
    const key = String(value?.key ?? '')
      .trim()
      .toLowerCase();
    if (!key || merged.has(key) || semanticTokens(value).some((token) => semanticKeys.has(token)))
      continue;
    const swatches = Array.isArray(value.swatches)
      ? value.swatches
          .map((swatch: any) =>
            typeof swatch === 'string' ? swatch.trim() : String(swatch?.value ?? '').trim(),
          )
          .filter((swatch: string) => HEX_SWATCH.test(swatch))
      : [];
    if (!swatches.length) {
      const fallback =
        COLOR_SWATCH_FALLBACKS[key] ??
        COLOR_SWATCH_FALLBACKS[
          String(value.name ?? '')
            .trim()
            .toLowerCase()
        ];
      if (fallback) swatches.push(fallback);
    }
    if (!swatches.length) continue;
    const family = normalizeColorFamily(value.family);
    merged.set(key, {
      ...value,
      key,
      family:
        typeof family === 'string' && (COLOR_FAMILY_VALUES as readonly string[]).includes(family)
          ? family
          : undefined,
      swatches,
    });
    for (const token of semanticTokens(value)) semanticKeys.set(token, key);
  }
  // Collapse legacy duplicate keys already stored in the product type. Keep
  // the first definition so existing references remain stable.
  const unique = new Map<string, any>();
  for (const value of merged.values()) {
    const identity =
      semanticTokens(value).find((token) => token) || String(value?.key ?? '').toLowerCase();
    if (identity && !unique.has(identity)) unique.set(identity, value);
  }
  return [...unique.values()];
}

function mergeEnumValues(current: string[] = [], proposed: unknown): string[] {
  const seen = new Set(current.map((value) => String(value).trim().toLowerCase()).filter(Boolean));
  const merged = current.filter((value) => String(value).trim());
  if (!Array.isArray(proposed)) return merged;
  for (const value of proposed) {
    const normalized = String(value ?? '').trim();
    const key = normalized.toLowerCase();
    if (normalized && !seen.has(key)) {
      seen.add(key);
      merged.push(normalized);
    }
  }
  return merged;
}

/**
 * AI may extend allowed values, but it cannot redesign a persisted product
 * type. Keys, labels, kinds, flags, constraints, ordering, name and version all
 * remain database-owned.
 */
export function buildSafeProductTypeValueUpdate(
  current: ProductTypeOption,
  proposed: unknown,
): ProductTypeOption {
  const proposals = proposedAttributes(proposed);
  const byKey = new Map(
    proposals
      .filter((attribute) => attribute && typeof attribute.key === 'string')
      .map((attribute) => [attribute.key, attribute]),
  );

  return {
    ...current,
    attributes: current.attributes.map((attribute) => {
      const candidate = byKey.get(attribute.key);
      if (!candidate || candidate.kind !== attribute.kind) return attribute;

      if (attribute.kind === 'color') {
        return {
          ...attribute,
          values: mergeColorValues(attribute.values ?? [], candidate.values),
        };
      }
      if (attribute.kind === 'enum' || attribute.kind === 'multi-enum') {
        return {
          ...attribute,
          enumValues: mergeEnumValues(attribute.enumValues ?? [], candidate.enumValues),
        };
      }
      return attribute;
    }),
  };
}
