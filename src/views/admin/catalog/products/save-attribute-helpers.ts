import type { AttributeDef } from '@/business/model-access/catalog/ProductType';
import type { AttributeRecord } from './product-dto-types';

export function attributeDefaultValue(
  def: AttributeDef,
): string | number | boolean | string[] | undefined {
  switch (def.kind) {
    case 'text':
      return '';
    case 'number':
      return undefined;
    case 'boolean':
      return false;
    case 'enum':
      return '';
    case 'multi-enum':
      return [];
    case 'json':
      return '';
    case 'color':
      return '';
    default:
      return undefined;
  }
}

export function adaptAttributeValue(def: AttributeDef, value: unknown): unknown {
  if (value === undefined || value === null) {
    return attributeDefaultValue(def);
  }

  switch (def.kind) {
    case 'text':
      return String(value ?? '');
    case 'number':
      if (typeof value === 'number') return value;
      if (typeof value === 'string' && value.trim().length === 0) return undefined;
      return Number(value);
    case 'boolean':
      return Boolean(value);
    case 'enum':
      return String(value);
    case 'multi-enum':
      if (Array.isArray(value)) {
        return value.map((item) => String(item));
      }
      return value != null ? [String(value)] : [];
    case 'json':
      try {
        return JSON.stringify(value, null, 2);
      } catch {
        return typeof value === 'string' ? value : JSON.stringify(value);
      }
    case 'color':
      if (typeof value === 'string') {
        return value;
      }
      if (
        typeof value === 'object' &&
        value !== null &&
        'key' in (value as Record<string, unknown>)
      ) {
        const key = (value as { key?: string }).key;
        return key ?? '';
      }
      return '';
    default:
      return value;
  }
}

export function attributesArrayToRecord(
  attributes: Array<{ key: string; value: unknown }> | undefined,
  defs: AttributeDef[],
): AttributeRecord {
  const map = new Map<string, unknown>();
  (attributes ?? []).forEach((item) => {
    map.set(item.key, item.value);
  });

  const record: AttributeRecord = {};
  defs.forEach((def) => {
    record[def.key] = adaptAttributeValue(def, map.get(def.key));
  });
  return record;
}
