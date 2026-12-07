'use client';

import { usePlpController } from './plp-spec.plp-controller';
import { renderPlp } from './plp-spec.plp-view';

export default function PlpSpec({ vendorId }: { vendorId: string }) {
  const model = usePlpController({ vendorId });
  return renderPlp(model);
}
