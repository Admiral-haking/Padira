/**
 * User message for the Digikala → site conversion: data only.
 *
 * The rules that used to be repeated here now live solely in DGK_SYSTEM_PROMPT.
 * Restating them cost input tokens on every import and, worse, split the contract
 * across two files that drifted apart. Add new rules to the system prompt.
 */
export const DGK_USER_PROMPT_TEMPLATE = `PRODUCT:
{{productJson}}

VARIANTS:
{{variantsJson}}

PRODUCT TYPE ATTRIBUTES:
{{productTypeAttributesJson}}

AVAILABLE CATEGORIES ({id, path}):
{{categoriesJson}}

Convert this product now, following the system rules exactly.`;
