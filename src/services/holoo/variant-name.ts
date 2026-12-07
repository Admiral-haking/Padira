/**
 * Build a UNIQUE Holoo product name for a site variant.
 *
 * Every variant of a product becomes its own Holoo product (keyed by the
 * variant barcode). They all share the product title, but Holoo rejects
 * duplicate product names — so without a distinguishing suffix only the first
 * variant of a multi-variant product imports and the rest are dropped.
 *
 * We append the variant's distinguishing attributes (size / color). When those
 * are absent we fall back to the site SKU, not the accounting barcode, because
 * the barcode is already sent as Holoo's product Code.
 */
type VariantAttr = { key?: string; value?: unknown };

function attrText(value: unknown): string {
  if (value == null) return '';
  if (typeof value === 'object') {
    const o = value as { name?: unknown; key?: unknown };
    return String(o.name ?? o.key ?? '').trim();
  }
  return String(value).trim();
}

export function holooVariantName(
  title: string,
  variant: { attributeValues?: VariantAttr[]; sku?: string },
): string {
  const base = String(title || '').trim();
  const attrs = Array.isArray(variant?.attributeValues) ? variant.attributeValues : [];

  const parts: string[] = [];
  for (const key of ['color', 'size']) {
    const a = attrs.find((x) => x?.key === key);
    const t = a ? attrText(a.value) : '';
    if (t) parts.push(t);
  }

  let suffix = parts.join(' ');
  if (!suffix) {
    suffix = String(variant?.sku || '').trim();
  }

  const name = suffix ? `${base} - ${suffix}` : base;
  return name.slice(0, 150);
}
