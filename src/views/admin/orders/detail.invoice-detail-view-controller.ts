'use client';

import { axiosRequest } from '@/utils/axios-request';
import { useEffect, useMemo, useRef, useState, useTransition } from 'react';
import useRequestCache from '@/hooks/use-request-cache';
import Link from 'next/link';
import { useReactToPrint } from 'react-to-print';
import {
  Alert,
  Button,
  Box,
  Card,
  CardContent,
  Chip,
  Container,
  Divider,
  Grid,
  IconButton,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  Stack,
  Tooltip,
  Typography,
  CardHeader,
} from '@mui/material';
import ReplyRoundedIcon from '@mui/icons-material/ReplyRounded';
import LocalShippingRoundedIcon from '@mui/icons-material/LocalShippingRounded';
import PaymentsRoundedIcon from '@mui/icons-material/PaymentsRounded';
import PhoneRoundedIcon from '@mui/icons-material/PhoneRounded';
import PersonRoundedIcon from '@mui/icons-material/PersonRounded';
import PlaceRoundedIcon from '@mui/icons-material/PlaceRounded';
import PercentRoundedIcon from '@mui/icons-material/PercentRounded';
import ScheduleRoundedIcon from '@mui/icons-material/ScheduleRounded';
import InvoiceLinesTable, { type InvoiceLineView } from './components/InvoiceLinesTable';
import SnappPayUpdateDialog, {
  type SnappPayUpdatePayload,
  type SnappPayUpdateSummary,
} from './components/SnappPayUpdateDialog';
import ProgressUpdateForm, { type InvoiceProgressView } from './components/ProgressUpdateForm';
import StatusChip from './components/StatusChip';
import StatusUpdateForm from './components/StatusUpdateForm';
import {
  formatToman,
  STATUS_LABELS,
  INVOICE_STATUSES,
  PROGRESS_LABELS,
  type InvoiceStatus,
} from './constants';
import Splash from '@/components/splash';
import { ORDER_PROGRESS_FREEZE_MS } from '@/orders/constants/progress';
import { ContentCopy } from '@mui/icons-material';
import { toast } from 'sonner';
import { copyShippingText } from '@/orders/utils/shippingText';
import {
  cancelSnappPayInvoiceAction,
  updateSnappPayInvoiceAction,
} from '@/app/admin/orders/[id]/actions';
import ReceiptToPrint from './components/ReceiptToPrint';
import AuditHistory from '@/components/admin/audit-history';
import {
  dateFormatter,
  serializeInvoice,
  statusProgress,
  fetchInvoice,
  type InvoiceView,
  type FetchError,
} from './detail-helpers';
import { InvoiceDetailProps } from './detail';

export function useInvoiceDetailViewController({ invoiceId }: InvoiceDetailProps) {
  const { data, error, isLoading, mutate } = useRequestCache(
    `/api/invoices/${invoiceId}`,
    fetchInvoice,
  );
  const invoice = useMemo<InvoiceView | null>(() => {
    if (!data?.data) return null;
    return serializeInvoice(data.data);
  }, [data]);

  // Bridge to the marketplaces: which panels each line's product is linked on.
  // Match on the site variant id (the marketplace records carry it); the line's
  // sku is not the marketplace barcode.
  const variantIds = useMemo(
    () =>
      Array.from(
        new Set((invoice?.lines ?? []).map((l) => l.variantId).filter(Boolean) as string[]),
      ),
    [invoice?.lines],
  );
  const { data: presenceData } = useRequestCache(
    variantIds.length ? ['marketplace-presence', variantIds.join(',')] : null,
    async () => {
      const res = await axiosRequest('/api/admin/orders/marketplace-presence', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ variantIds }),
      });
      if (!res.ok) return { presence: {} };
      return res.json() as Promise<{
        presence: Record<string, import('./components/MarketplacePresence').LinePresence>;
      }>;
    },
  );
  const presence = presenceData?.presence;

  const [currentStatus, setCurrentStatus] = useState<InvoiceStatus | null>(null);
  const [isSnappPayPending, startSnappPayTransition] = useTransition();
  const [isSnappPayUpdateDialogOpen, setSnappPayUpdateDialogOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const printRef = useRef<HTMLDivElement>(null);
  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: invoice ? `receipt-${invoice.number}` : 'receipt',
    pageStyle: `
      @page {
        size: 80mm auto;
        margin: 5mm;
      }
      body {
        margin: 0;
        font-family: "Roboto Mono","Courier New",monospace;
        -webkit-print-color-adjust: exact;
        direction: rtl;
      }
    `,
  });

  useEffect(() => {
    if (invoice?.status) {
      setCurrentStatus(invoice.status);
    }
  }, [invoice?.status]);

  return {
    invoiceId,
    data,
    error,
    isLoading,
    mutate,
    invoice,
    variantIds,
    presenceData,
    presence,
    currentStatus,
    setCurrentStatus,
    isSnappPayPending,
    startSnappPayTransition,
    isSnappPayUpdateDialogOpen,
    setSnappPayUpdateDialogOpen,
    editOpen,
    setEditOpen,
    printRef,
    handlePrint,
  };
}
