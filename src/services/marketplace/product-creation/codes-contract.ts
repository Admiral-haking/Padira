export type CodeAssignmentVariant = {
  id: string;
  supplierCode?: string;
};

export type CodeAssignment = {
  variantId: string;
  code: string;
};

export function buildCodeAssignments(input: {
  variants: CodeAssignmentVariant[];
  codes: string[];
}): CodeAssignment[] {
  const missing = input.variants.filter(
    (variant) => Boolean(String(variant.id).trim()) && !String(variant.supplierCode ?? '').trim(),
  );
  return missing.flatMap((variant, index) => {
    const code = String(input.codes[index] ?? '').trim();
    if (!code) return [];
    return [{ variantId: String(variant.id), code }];
  });
}
