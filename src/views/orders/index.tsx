'use client';
import { useOrdersViewController } from './index.orders-view-controller';
import { renderOrdersView } from './index.orders-view-view';

import { useMemo, useRef, useState, useCallback } from 'react';
import useRequestCache from '@/hooks/use-request-cache';
import Link from 'next/link';
import { useReactToPrint } from 'react-to-print';
import { Alert, Box, Button, Chip, Container, Grid, Paper, Stack, Typography } from '@mui/material';
import ShoppingBagRoundedIcon from '@mui/icons-material/ShoppingBagRounded';
import CreditScoreRoundedIcon from '@mui/icons-material/CreditScoreRounded';
import PendingActionsRoundedIcon from '@mui/icons-material/PendingActionsRounded';
import SavingsRoundedIcon from '@mui/icons-material/SavingsRounded';

import { useAuth, useLoginDialog } from '@/auth';
import { useCart } from '@/hooks/cart/useCart';
import type { Invoice, SiteInfo } from './orders-types';
import {
  buildAddressText,
  computeLineOfferSavings,
  fetcher,
  formatPrice,
  siteInfoFetcher,
} from './orders-helpers';
import SummaryCard from './components/SummaryCard';
import LoadingState from './components/LoadingState';
import EmptyState from './components/EmptyState';
import PrintableInvoice from './components/PrintableInvoice';
import OrderCard from './components/OrderCard';

export default function OrdersView() {
  const model = useOrdersViewController();
  return renderOrdersView(model);
}
