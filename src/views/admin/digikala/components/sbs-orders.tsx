'use client';

import { useSbsOrdersController } from './sbs-orders.sbs-orders-controller';
import { renderSbsOrders } from './sbs-orders.sbs-orders-view';

export default function SbsOrders({ vendorId }: { vendorId: string }) {
  const model = useSbsOrdersController({ vendorId });
  return renderSbsOrders(model);
}
