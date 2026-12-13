'use client';
import { useOrdersViewController } from './index.orders-view-controller';
import { renderOrdersView } from './index.orders-view-view';

export default function OrdersView() {
  const model = useOrdersViewController();
  return renderOrdersView(model);
}
