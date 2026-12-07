'use client';

import { useOrderHistoryController } from './order-history.order-history-controller';
import { renderOrderHistory } from './order-history.order-history-view';

export default function OrderHistory({ vendorId }: { vendorId: string }) {
  const model = useOrderHistoryController({ vendorId });
  return renderOrderHistory(model);
}
