import type { AttributeDef } from '@/business/model-access/catalog/ProductType';
import type { AttributeRecord } from './product-dto-types';
import { attributeDefaultValue } from './save-attribute-helpers';
import {
  findMatchingImportedSpecification,
  normalizeDigikalaImportText,
} from './product-import-mapping';
import type { DigikalaImportedVariant } from './product-import-api';

export function splitImportedAttributeCandidates(value: unknown): string[] {
  return normalizeDigikalaImportText(value)
    .split(/[,،|/]+/)
    .map((candidate) => candidate.trim())
    .filter(Boolean);
}

export function matchImportedAttributeValue(attribute: AttributeDef, value: unknown): unknown {
  const candidates = splitImportedAttributeCandidates(value);
  if (!candidates.length) return attributeDefaultValue(attribute);
  if (attribute.kind === 'color' || attribute.kind === 'enum') {
    const options =
      attribute.kind === 'color'
        ? (attribute.values ?? [])
        : (attribute.enumValues ?? attribute.values ?? []);
    const option = options.find((item) => {
      const labels =
        typeof item === 'string' ? [item] : [item.key, item.name, ...(item.aliases ?? [])];
      return candidates.some((candidate) =>
        labels.some((label) => splitImportedAttributeCandidates(label).includes(candidate)),
      );
    });
    return typeof option === 'string' ? option : (option?.key ?? String(value).trim());
  }
  if (attribute.kind === 'multi-enum') return splitImportedAttributeCandidates(value);
  if (attribute.kind === 'number') return Number(normalizeDigikalaImportText(value)) || undefined;
  return String(value).trim();
}

export function buildImportedAttributeValues({
  attributes,
  variants,
  specifications,
}: {
  attributes: AttributeDef[];
  variants: DigikalaImportedVariant[];
  specifications: Map<string, string>;
}): { global: AttributeRecord; variant: AttributeRecord[] } {
  const variantAttributes = attributes.filter((attribute) => attribute.variant);
  const globalAttributes = attributes.filter((attribute) => !attribute.variant);
  const findSourceValue = (attribute: AttributeDef, variant?: DigikalaImportedVariant) => {
    const key = normalizeDigikalaImportText(`${attribute.key} ${attribute.label}`);
    if (key.includes('رنگ') || key.includes('color')) return variant?.color;
    if (key.includes('سایز') || key.includes('size')) return variant?.size;
    return (
      specifications.get(normalizeDigikalaImportText(attribute.label)) ??
      findMatchingImportedSpecification(attribute, specifications)
    );
  };

  const variantValues = variants.map((variant) => {
    const values: AttributeRecord = {};
    variantAttributes.forEach((attribute) => {
      values[attribute.key] = matchImportedAttributeValue(
        attribute,
        findSourceValue(attribute, variant),
      );
    });
    return values;
  });
  const global: AttributeRecord = {};
  globalAttributes.forEach((attribute) => {
    global[attribute.key] = matchImportedAttributeValue(attribute, findSourceValue(attribute));
  });
  return { global, variant: variantValues };
}
