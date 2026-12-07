import { getServiceInfo } from '@/services/settings/servicesService';
import { getDgkToken } from './token';

function normalizeSellerCode(value: unknown) {
  return String(value ?? '')
    .trim()
    .replace(/[۰-۹]/g, (digit) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)));
}

/**
 * Digikala requires this exact User-Agent on every request authenticated with a
 * Self Token. Seller codes are stored per marketplace account, never inferred
 * from a product supplier code (those are variant identifiers).
 */
export async function getDgkSelfTokenUserAgent(vendorId: string): Promise<string> {
  const configured = await getServiceInfo<{ sellerCode?: string; seller_code?: string }>(
    'dgk',
    'seller_code',
    vendorId,
  );
  const sellerCode = normalizeSellerCode(
    configured?.sellerCode ?? configured?.seller_code ?? process.env.DIGIKALA_SELLER_CODE ?? '',
  );

  if (!sellerCode) {
    throw new Error(`digikala_seller_code_missing:${vendorId}`);
  }

  return `DigikalaTrustedBot/SelfToken/${sellerCode}`;
}

export async function getDgkSelfTokenHeaders(vendorId: string) {
  return {
    Authorization: `Bearer ${await getDgkToken(vendorId)}`,
    'User-Agent': await getDgkSelfTokenUserAgent(vendorId),
  };
}
