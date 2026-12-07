'use client';

import { useSellerAccessController } from './seller-access.seller-access-controller';
import { renderSellerAccess } from './seller-access.seller-access-view';

export default function SellerAccess({ vendorId }: { vendorId: string }) {
  const model = useSellerAccessController({ vendorId });
  return renderSellerAccess(model);
}
