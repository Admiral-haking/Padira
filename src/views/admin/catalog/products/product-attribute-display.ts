import type { AttributeDef } from '@/business/model-access/catalog/ProductType';

/** Resolve persisted enum/color keys to an operator-facing label. */
export function formatAttributeDisplayValue(attribute: AttributeDef, value: unknown): string {
  if (Array.isArray(value)) {
    return value
      .map((item) => formatAttributeDisplayValue(attribute, item))
      .filter(Boolean)
      .join(', ');
  }
  if (value === undefined || value === null || value === '') return '';
  if (typeof value === 'object') {
    const item = value as Record<string, unknown>;
    return String(item.name ?? item.rtlName ?? item.label ?? item.value ?? item.key ?? '').trim();
  }

  const raw = String(value).trim();
  const options =
    attribute.kind === 'color' ? (attribute.values ?? []) : (attribute.enumValues ?? []);
  const matched = options.find((option) => {
    if (typeof option === 'string') return option.trim() === raw;
    const item = option as {
      key?: unknown;
      name?: unknown;
      rtlName?: unknown;
      label?: unknown;
      aliases?: unknown[];
    };
    return [item.key, item.name, item.rtlName, item.label, ...(item.aliases ?? [])]
      .filter(Boolean)
      .some((candidate) => String(candidate).trim() === raw);
  });
  if (matched && typeof matched === 'object') {
    const item = matched as unknown as Record<string, unknown>;
    return String(item.name ?? item.rtlName ?? item.label ?? item.key ?? raw).trim();
  }
  return raw;
}
