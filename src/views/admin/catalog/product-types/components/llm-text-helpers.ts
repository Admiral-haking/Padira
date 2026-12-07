/**
 * Compact tool results for the product-type chat assistant.
 *
 * Tool results stay in the message history for the rest of the conversation, so
 * dumping the whole form (and, for validation, the whole form *again* inside the
 * zod result) meant every later turn re-paid for state the model had already seen.
 */

/**
 * Snapshot of the product-type form for a tool result.
 *
 * Colour attributes are the expensive part: each colour carries up to six hex
 * swatches plus family/rtlName/aliases. The model needs to know which colours
 * exist and whether they are well-formed — a swatch count and the first code say
 * that in a fraction of the tokens.
 */
export function summarizeProductTypeForm(values: Record<string, any>): string {
  const attributes = Array.isArray(values?.attributes) ? values.attributes : [];
  return JSON.stringify({
    name: values?.name,
    version: values?.version,
    attributes: attributes.map((attr: Record<string, any>, index: number) => ({
      index,
      key: attr?.key,
      label: attr?.label,
      kind: attr?.kind,
      ...(attr?.required ? { required: true } : {}),
      ...(attr?.variant ? { variant: true } : {}),
      ...(attr?.filterable ? { filterable: true } : {}),
      ...(attr?.searchable ? { searchable: true } : {}),
      ...(attr?.unit ? { unit: attr.unit } : {}),
      ...(attr?.min ? { min: attr.min } : {}),
      ...(attr?.max ? { max: attr.max } : {}),
      ...(attr?.regex ? { regex: attr.regex } : {}),
      ...(attr?.enumValuesText
        ? {
            enumValues: String(attr.enumValuesText)
              .split('\n')
              .map((value: string) => value.trim())
              .filter(Boolean),
          }
        : {}),
      ...(Array.isArray(attr?.colorValues) && attr.colorValues.length
        ? {
            colorValues: attr.colorValues.map((color: Record<string, any>) => ({
              key: color?.key,
              name: color?.name,
              family: color?.family || undefined,
              swatchCount: Array.isArray(color?.swatches) ? color.swatches.length : 0,
              firstSwatch: Array.isArray(color?.swatches) ? color.swatches[0]?.value : undefined,
            })),
          }
        : {}),
    })),
  });
}

/**
 * Zod validation result for a tool reply. On success `safeParse` echoes the whole
 * parsed form back under `data`, which the model already has — so only the
 * verdict travels. On failure the issues are what matter, flattened to
 * `path: message` lines and capped so a broken form can't flood the context.
 */
export function summarizeValidation(result: {
  success: boolean;
  error?: { issues?: ReadonlyArray<{ path?: ReadonlyArray<PropertyKey>; message?: string }> };
}): string {
  if (result.success) return JSON.stringify({ success: true });
  const issues = (result.error?.issues ?? []).slice(0, 20).map((issue) => ({
    path: (issue.path ?? []).map((segment) => String(segment)).join('.'),
    message: issue.message,
  }));
  return JSON.stringify({ success: false, issues });
}
