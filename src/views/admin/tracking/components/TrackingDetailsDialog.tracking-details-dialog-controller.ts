'use client';
import { useState } from 'react';
import { Avatar, Box, Button, Chip, MenuItem, Stack, TextField, Typography } from '@mui/material';
import Link from 'next/link';
import { BSL_TRANSPORT_LABELS, BSL_TRANSPORTS } from '@/basalaam/constants/route';
import Orderly from '@/components/orderly';
import { TrackingListResponse } from '../type';
import { splitCustomerName } from '../tracking-helpers';

export function useTrackingDetailsDialogController({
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
  const [trackingCode, setTrackingCode] = useState(
    item.items.find((row) => row.trackingCode)?.trackingCode || '',
  );
  const [shippingServiceId, setShippingServiceId] = useState(item.shippingServiceId || '');
  const [websiteStatus, setWebsiteStatus] = useState(item.orderStatus || '');
  const [websiteProgress, setWebsiteProgress] = useState(item.progressState || '');
  const [websiteTrackingCode, setWebsiteTrackingCode] = useState(
    item.items.find((row) => row.trackingCode)?.trackingCode || '',
  );
  const [customerName, setCustomerName] = useState(item.customerName || '');
  const [customerPhone, setCustomerPhone] = useState(item.customerPhone || '');
  const [customerPostalCode, setCustomerPostalCode] = useState(item.customerPostalCode || '');
  const [customerAddress, setCustomerAddress] = useState(item.customerAddress || '');
  const [customerCity, setCustomerCity] = useState(item.customerCity || '');
  const [customerState, setCustomerState] = useState(item.customerState || '');
  const transportOptions = Object.values(BSL_TRANSPORTS).filter(
    (value): value is BSL_TRANSPORTS => typeof value === 'number',
  );
  const [customerFirstName, customerLastName] = splitCustomerName(customerName);

  return {
    item,
    onCopy,
    onBasalaamAction,
    onWebsiteAction,
    trackingCode,
    setTrackingCode,
    shippingServiceId,
    setShippingServiceId,
    websiteStatus,
    setWebsiteStatus,
    websiteProgress,
    setWebsiteProgress,
    websiteTrackingCode,
    setWebsiteTrackingCode,
    customerName,
    setCustomerName,
    customerPhone,
    setCustomerPhone,
    customerPostalCode,
    setCustomerPostalCode,
    customerAddress,
    setCustomerAddress,
    customerCity,
    setCustomerCity,
    customerState,
    setCustomerState,
    transportOptions,
    customerFirstName,
    customerLastName,
  };
}
