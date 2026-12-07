'use client';
import { useTrackingDetailsDialogController } from './TrackingDetailsDialog.tracking-details-dialog-controller';
import { renderTrackingDetailsDialog } from './TrackingDetailsDialog.tracking-details-dialog-view';

import { useState } from 'react';
import { Avatar, Box, Button, Chip, MenuItem, Stack, TextField, Typography } from '@mui/material';
import Link from 'next/link';

import { BSL_TRANSPORT_LABELS, BSL_TRANSPORTS } from '@/basalaam/constants/route';
import Orderly from '@/components/orderly';
import { TrackingListResponse } from '../type';
import { splitCustomerName } from '../tracking-helpers';

export default function TrackingDetailsDialog({
  item,
  onCopy,
  onBasalaamAction,
  onWebsiteAction,
}: {
  item: TrackingListResponse['items'][number];
  onCopy: VoidFunction;
  onBasalaamAction: (
    item: TrackingListResponse['items'][number],
    action: 'basalaam-accept' | 'basalaam-send',
    trackingCode?: string,
    shippingServiceId?: string,
  ) => void;
  onWebsiteAction: (
    item: TrackingListResponse['items'][number],
    payload: Record<string, string>,
  ) => void;
}) {
  const model = useTrackingDetailsDialogController({
    item,
    onCopy,
    onBasalaamAction,
    onWebsiteAction,
  });
  return renderTrackingDetailsDialog(model);
}
