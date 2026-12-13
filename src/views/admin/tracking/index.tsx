'use client';
import { useTrackingController } from './index.tracking-controller';
import { renderTracking } from './index.tracking-view';

export default function Tracking() {
  const model = useTrackingController();
  return renderTracking(model);
}
