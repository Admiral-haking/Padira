import { colorLookupToken } from './ai-product-attribute-utils';

type RepairCandidate = {
  path: string;
  current: unknown;
  nextKey: string;
};

/** Return deterministic color-key repairs without reading or mutating React form state. */
export function buildKnownColorRepairs(
  values: Record<string, any>,
  productTypes: any[],
): RepairCandidate[] {
  const type = (productTypes ?? []).find(
    (item: any) => String(item?.id ?? item?._id ?? '') === String(values?.productTypeId ?? ''),
  );
  const colorAttributes = (type?.attributes ?? []).filter(
    (attribute: any) => attribute?.kind === 'color',
  );
  if (!colorAttributes.length || !Array.isArray(values?.variants)) return [];

  const repairs: RepairCandidate[] = [];
  values.variants.forEach((variant: any, index: number) => {
    colorAttributes.forEach((attribute: any) => {
      const current = variant?.attributeValues?.[attribute.key];
      const currentToken = colorLookupToken(current);
      if (!currentToken) return;
      const candidates = (attribute.values ?? []).filter((option: any) => {
        const tokens = [option.key, option.name, option.rtlName, ...(option.aliases ?? [])]
          .map(colorLookupToken)
          .filter(Boolean);
        return tokens.includes(currentToken);
      });
      if (candidates.length !== 1) return;
      const nextKey = String(candidates[0].key ?? '').trim();
      if (!nextKey || nextKey === current) return;
      repairs.push({
        path: `variants.${index}.attributeValues.${attribute.key}`,
        current,
        nextKey,
      });
    });
  });
  return repairs;
}
