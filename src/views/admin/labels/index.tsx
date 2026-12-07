'use client';

import { useLabelsController } from './index.labels-controller';
import { renderLabels } from './index.labels-view';

export default function LabelsView() {
  return renderLabels(useLabelsController());
}
