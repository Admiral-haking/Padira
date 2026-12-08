'use client';

/**
 * Kept as a data contract for the order loader, but intentionally renders no
 * external marketplace controls in Padira. Worker, Digikala, Snapp Shop and
 * Basalam surfaces are disabled; the order detail remains store-only.
 */
export type LinePresence = {
  dgk: {
    dgkProductId: number;
    dgkVariantId: number;
    vendorId: string;
    quantity: number;
    price: number;
  }[];
  snp: { snpProductId: string; vendorId: string; quantity: number; price: number }[];
  bsl: {
    bslProductId: number;
    bslVariantId: number;
    vendorId: string;
    quantity: number;
    price: number;
  }[];
};

export default function MarketplacePresence(_props: { presence?: LinePresence }) {
  return null;
}
