'use client';

import { useInventoryRiskController } from './index.inventory-risk-controller';
import { renderInventoryRisk } from './index.inventory-risk-view';

export default function InventoryRiskView() {
  return renderInventoryRisk(useInventoryRiskController());
}
