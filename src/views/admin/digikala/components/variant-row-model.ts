import { variantCodeKey } from './variant-helpers';

export function getVariantRowIdentity(
  variant: Record<string, unknown>,
  index: number,
  activeCodeKey: string,
  accountingCode: string,
) {
  const existingSupplierCode = String(
    variant.supplier_code ?? variant.seller_code ?? variant.sellerCode ?? '',
  ).trim();
  const codeKey = variantCodeKey(variant, index);
  return {
    existingSupplierCode,
    siteSupplierCode: String(variant.site_supplier_code ?? '').trim(),
    registeredInDigikala: Boolean(existingSupplierCode),
    isActiveCodeRow: Boolean(accountingCode) && activeCodeKey === codeKey,
    codeKey,
  };
}
