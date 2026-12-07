'use client';

import { useWarehousesController } from './warehouses.warehouses-controller';
import { renderWarehouses } from './warehouses.warehouses-view';

export default function Warehouses({ vendorId }: { vendorId: string }) {
  const model = useWarehousesController({ vendorId });
  return renderWarehouses(model);
}
