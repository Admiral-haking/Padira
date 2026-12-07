'use client';

import { useInventoryEventsController } from './index.inventory-events-controller';
import { renderInventoryEvents } from './index.inventory-events-view';

export default function InventoryEventsView({ variantId }: { variantId: string }) {
  return renderInventoryEvents(useInventoryEventsController(variantId));
}
