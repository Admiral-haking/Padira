import { type AttributeDef, type ColorValue } from '@/models/catalog/ProductType';
import { normalizeSearchText } from '@/utils/text';

export function extractAttributeValue(
  attributes: { key: string; value: unknown }[],
  key: string,
): unknown | undefined {
  return attributes.find((attr) => attr.key === key)?.value;
}

export function collectSearchableValues(
  defs: AttributeDef[],
  values: { key: string; value: unknown }[],
): string[] {
  const output: string[] = [];
  defs
    .filter((attr) => attr.searchable)
    .forEach((attr) => {
      const value = extractAttributeValue(values, attr.key);
      if (value === undefined || value === null) return;
      if (attr.kind === 'color') {
        if (typeof value === 'string') {
          output.push(value);
        } else if (typeof value === 'object' && value !== null) {
          const color = value as ColorValue;
          output.push(color.name);
          output.push(color.key);
          if (Array.isArray(color.aliases)) {
            color.aliases.forEach((alias) => output.push(alias));
          }
        }
        return;
      }
      if (Array.isArray(value)) {
        value.forEach((item) => output.push(String(item)));
      } else {
        output.push(String(value));
      }
    });
  return output;
}

export function serializeFilterableValue(attr: AttributeDef, value: unknown): unknown | unknown[] {
  if (value === undefined || value === null) {
    return undefined;
  }
  if (Array.isArray(value)) {
    const collected: unknown[] = [];
    value.forEach((item) => {
      const serialized = serializeFilterableValue(attr, item);
      if (Array.isArray(serialized)) {
        collected.push(...serialized);
      } else if (serialized !== undefined) {
        collected.push(serialized);
      }
    });
    return collected.length > 0 ? collected : undefined;
  }
  if (attr.kind === 'color') {
    if (typeof value === 'object') {
      const color = value as Partial<ColorValue>;
      return color.key ?? undefined;
    }
    return value;
  }
  return value;
}

export function materializeFilterableAttributes(
  defs: AttributeDef[],
  globalValues: { key: string; value: unknown }[],
  variants: { attributeValues: { key: string; value: unknown }[] }[],
): Record<string, unknown> {
  const mat: Record<string, unknown> = {};
  const filterableGlobals = defs.filter((attr) => attr.filterable && !attr.variant);
  const filterableVariants = defs.filter((attr) => attr.filterable && attr.variant);

  filterableGlobals.forEach((attr) => {
    const value = extractAttributeValue(globalValues, attr.key);
    if (value !== undefined) {
      const serialized = serializeFilterableValue(attr, value);
      if (serialized !== undefined) {
        mat[attr.key] = serialized;
      }
    }
  });

  filterableVariants.forEach((attr) => {
    const set = new Set<unknown>();
    variants.forEach((variant) => {
      const value = extractAttributeValue(variant.attributeValues, attr.key);
      if (value === undefined || value === null) return;
      const serialized = serializeFilterableValue(attr, value);
      if (Array.isArray(serialized)) {
        serialized.forEach((item) => set.add(item));
      } else if (serialized !== undefined) {
        set.add(serialized);
      }
    });
    if (set.size > 0) {
      mat[attr.key] = Array.from(set);
    }
  });

  return mat;
}

export function computeSearchableText(
  title: string,
  brand: string | undefined,
  productTypeDefs: AttributeDef[],
  globalValues: { key: string; value: unknown }[],
  variants: { attributeValues: { key: string; value: unknown }[] }[],
): string {
  const pieces: string[] = [title];
  if (brand) pieces.push(brand);
  pieces.push(
    ...collectSearchableValues(
      productTypeDefs.filter((attr) => !attr.variant),
      globalValues,
    ),
  );
  variants.forEach((variant) => {
    pieces.push(
      ...collectSearchableValues(
        productTypeDefs.filter((attr) => attr.variant),
        variant.attributeValues,
      ),
    );
  });
  return pieces
    .filter((part) => typeof part === 'string' && part.trim().length > 0)
    .map((part) => normalizeSearchText(part))
    .filter(Boolean)
    .join(' ');
}
