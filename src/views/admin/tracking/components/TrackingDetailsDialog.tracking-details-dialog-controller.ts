'use client';
import { useState } from 'react';
import { TrackingListResponse } from '../type';
import { splitCustomerName } from '../tracking-helpers';

export function useTrackingDetailsDialogController({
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
  const [customerFirstName, customerLastName] = splitCustomerName(customerName);

  return {
    item,
    onCopy,
    onWebsiteAction,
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
    customerFirstName,
    customerLastName,
  };
}
