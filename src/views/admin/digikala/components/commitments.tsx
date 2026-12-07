'use client';

import { useCommitmentsController } from './commitments.commitments-controller';
import { renderCommitments } from './commitments.commitments-view';

export default function Commitments({ vendorId }: { vendorId: string }) {
  const model = useCommitmentsController({ vendorId });
  return renderCommitments(model);
}
