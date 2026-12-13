'use client';
import { useTrackingDetailsDialogController } from './TrackingDetailsDialog.tracking-details-dialog-controller';
import { renderTrackingDetailsDialog } from './TrackingDetailsDialog.tracking-details-dialog-view';
import { TrackingListResponse } from '../type';

export default function TrackingDetailsDialog({
  item,
  onCopy,
  onWebsiteAction,
}: {
  item: TrackingListResponse['items'][number];
  onCopy: VoidFunction;
  onWebsiteAction: (
    item: TrackingListResponse['items'][number],
    payload: Record<string, string>,
  ) => void;
}) {
  const model = useTrackingDetailsDialogController({
    item,
    onCopy,
    onWebsiteAction,
  });
  return renderTrackingDetailsDialog(model);
}
