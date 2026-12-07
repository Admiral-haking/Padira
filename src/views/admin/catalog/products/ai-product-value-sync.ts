import { resolveColorSwatch } from '@/components/product/card.shared';
import { colorLookupToken, generatedAttributeKey } from './ai-product-attribute-utils';

export type ProductTypeValueSync = {
  attributes: any[];
  additions: string[];
  colorRepairs: Array<{ variantIndex: number; attributeKey: string; nextKey: string }>;
};

/** Build a persisted product-type update from values observed in the current form. */
export function buildMissingAttributeValuesUpdate(
  type: { attributes?: any[] },
  variants: any[],
): ProductTypeValueSync | null {
  if (!Array.isArray(type?.attributes) || !Array.isArray(variants)) return null;
  const additions: string[] = [];
  let changed = false;
  const attributes = type.attributes.map((rawAttribute: any) => {
    const attribute = {
      ...rawAttribute,
      ...(rawAttribute.kind === 'color'
        ? { values: [...(rawAttribute.values ?? [])] }
        : { enumValues: [...(rawAttribute.enumValues ?? [])] }),
    };
    const seen = new Map<string, any>();
    for (const option of attribute.kind === 'color'
      ? (attribute.values ?? [])
      : (attribute.enumValues ?? [])) {
      const token = colorLookupToken(
        typeof option === 'string' ? option : (option?.key ?? option?.name),
      );
      if (token) seen.set(token, option);
    }
    variants
      .map((variant) => variant?.attributeValues?.[attribute.key])
      .flatMap((value) => (Array.isArray(value) ? value : [value]))
      .filter((value) => value !== undefined && value !== null && String(value).trim())
      .forEach((raw) => {
        const display =
          typeof raw === 'object'
            ? String(raw.name ?? raw.rtlName ?? raw.key ?? '').trim()
            : String(raw).trim();
        const token = colorLookupToken(display);
        if (!token || seen.has(token)) return;
        if (attribute.kind === 'color') {
          const option = {
            key: generatedAttributeKey(display),
            name: display,
            rtlName: display,
            swatches:
              typeof raw === 'object' && Array.isArray(raw.swatches) && raw.swatches.length
                ? raw.swatches
                : [resolveColorSwatch(display)],
            active: true,
          };
          seen.set(token, option);
          attribute.values = [...(attribute.values ?? []), option];
          additions.push(`${attribute.label || attribute.key}: ${display}`);
          changed = true;
        } else if (attribute.kind === 'enum' || attribute.kind === 'multi-enum') {
          attribute.enumValues = [...(attribute.enumValues ?? []), display];
          seen.set(token, display);
          additions.push(`${attribute.label || attribute.key}: ${display}`);
          changed = true;
        }
      });
    return attribute;
  });
  if (!changed) return null;

  const colorRepairs: ProductTypeValueSync['colorRepairs'] = [];
  variants.forEach((variant, variantIndex) => {
    attributes
      .filter((attribute) => attribute.kind === 'color')
      .forEach((attribute) => {
        const current = variant?.attributeValues?.[attribute.key];
        const display =
          typeof current === 'object' ? (current.name ?? current.rtlName ?? current.key) : current;
        const option = (attribute.values ?? []).find(
          (item: any) => colorLookupToken(item.name) === colorLookupToken(display),
        );
        if (option?.key)
          colorRepairs.push({ variantIndex, attributeKey: attribute.key, nextKey: option.key });
      });
  });
  return { attributes, additions, colorRepairs };
}
