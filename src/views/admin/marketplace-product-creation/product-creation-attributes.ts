import type { ProductCreationAttributeDraft } from './product-creation-payload';

export type ProductCreationRequiredAttribute = {
  id?: string;
  title?: string;
  titleOriginal?: string;
  required?: boolean;
  type?: string;
  values?: unknown[];
};

export type ProductCreationAttributeOption = { value: string; label: string };

export function normalizeProductCreationAttributeOptions(
  values: unknown,
): ProductCreationAttributeOption[] {
  if (!Array.isArray(values)) return [];
  const seen = new Set<string>();
  return values.flatMap((item) => {
    const record = item && typeof item === 'object' ? (item as Record<string, unknown>) : null;
    const value = String(record?.id ?? record?.value ?? record?.key ?? item ?? '').trim();
    const label = String(
      record?.title_fa ??
        record?.titleFa ??
        record?.label ??
        record?.title ??
        record?.name ??
        value,
    ).trim();
    if (!value || seen.has(value)) return [];
    seen.add(value);
    return [{ value, label: label || value }];
  });
}
export function upsertProductCreationAttribute(
  rows: ProductCreationAttributeDraft[],
  attribute: ProductCreationRequiredAttribute,
  value: string,
): ProductCreationAttributeDraft[] {
  const id = String(attribute.id ?? '').trim();
  if (!id) return rows;
  const existing = rows.some((row) => row.id === id);
  if (existing) {
    return rows.map((row) =>
      row.id === id ? { ...row, value, label: attribute.title || row.label, required: true } : row,
    );
  }
  return [...rows, { id, value, label: attribute.title, required: true }];
}
