'use client';
import { useInvoiceDetailViewController } from './detail.invoice-detail-view-controller';
import { renderInvoiceDetailView } from './detail.invoice-detail-view-view';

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

export interface InvoiceDetailProps {
  invoiceId: string;
}

export default function InvoiceDetailView({ invoiceId }: InvoiceDetailProps) {
  const model = useInvoiceDetailViewController({ invoiceId });
  return renderInvoiceDetailView(model);
}
