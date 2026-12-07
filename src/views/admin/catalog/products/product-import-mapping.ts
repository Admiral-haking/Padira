import type { AttributeDef } from '@/business/model-access/catalog/ProductType';
import type { ProductTypeOption } from './product-dto-types';

const normalizeSearchText = (value: unknown) =>
  String(value ?? '')
    .trim()
    .replace(/[يى]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[\u200c\u200f\u200e]/g, '')
    .toLocaleLowerCase('fa-IR');

export function normalizeDigikalaImportText(value: unknown): string {
  return normalizeSearchText(value);
}

/** Match an imported specification only when the product-type field has a real key. */
export function findMatchingImportedSpecification(
  attribute: Partial<Pick<AttributeDef, 'key' | 'label'>> & { title?: unknown; name?: unknown },
  specifications: Map<string, string>,
): string | undefined {
  const keys = [attribute.title, attribute.key, attribute.name]
    .map(normalizeSearchText)
    .filter(Boolean);
  if (!keys.length) return undefined;
  for (const [specKey, value] of specifications) {
    if (keys.some((key) => specKey.includes(key) || key.includes(specKey))) return value;
  }
  return undefined;
}

/** Select a compatible product type without trusting optional legacy fields. */
export function selectProductTypeForDigikalaImport(
  productTypes: ProductTypeOption[],
  product: { titleFa?: unknown; category?: unknown; categoryPath?: unknown[] },
): ProductTypeOption | undefined {
  const haystack = [product.titleFa, product.category, ...(product.categoryPath ?? [])]
    .filter(Boolean)
    .map(normalizeSearchText)
    .filter(Boolean)
    .join(' ');

  return (
    productTypes.find((type) => {
      const name = normalizeSearchText(type?.name);
      return Boolean(name && haystack.includes(name));
    }) ??
    productTypes.find((type) =>
      (Array.isArray(type?.attributes) ? type.attributes : []).some((attribute: AttributeDef) =>
        ['color', 'text', 'enum'].includes(attribute.kind),
      ),
    ) ??
    productTypes[0]
  );
}
