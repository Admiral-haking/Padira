'use client';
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
import { toast } from 'sonner';
import type { Invoice, SiteInfo } from './orders-types';
import {
  buildAddressText,
  computeLineOfferSavings,
  fetcher,
  formatPrice,
  mapInvoiceLineToCartLine,
  siteInfoFetcher,
} from './orders-helpers';
import SummaryCard from './components/SummaryCard';
import LoadingState from './components/LoadingState';
import EmptyState from './components/EmptyState';
import PrintableInvoice from './components/PrintableInvoice';
import OrderCard from './components/OrderCard';

export function useOrdersViewController() {
  const { user, status, isLoading: authLoading } = useAuth();
  const { openLogin } = useLoginDialog();
  const [invoiceToPrint, setInvoiceToPrint] = useState<Invoice | null>(null);
  const [copiedOrderId, setCopiedOrderId] = useState<string | null>(null);
  const printRef = useRef<HTMLDivElement>(null);
  const handlePrintInvoice = useReactToPrint({
    contentRef: printRef,
    documentTitle: invoiceToPrint ? `invoice-${invoiceToPrint.number}` : 'invoice',
    pageStyle: `
      @page { size: A4; margin: 0; }
      html, body { margin: 0; direction: rtl; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    `,
  });

  const downloadInvoice = (order: Invoice) => {
    setInvoiceToPrint(order);
    window.setTimeout(() => handlePrintInvoice(), 80);
  };

  const copyAddress = useCallback((order: Invoice) => {
    const text = buildAddressText(order.addressSnapshot);
    if (!text) return;
    navigator.clipboard
      .writeText(text)
      .then(() => {
        setCopiedOrderId(order._id || order.number);
        setTimeout(() => setCopiedOrderId(null), 2500);
      })
      .catch(() => {});
  }, []);

  const { itemsCount, addFixedLine, addPerUnitLine } = useCart();

  const { data: siteInfo = {} } = useRequestCache<SiteInfo>(
    '/api/settings/site-info',
    siteInfoFetcher,
    {
      revalidateOnFocus: false,
      dedupingInterval: 60_000,
    },
  );

  const userId = user?._id ?? user?.id;
  const {
    data: orders,
    error,
    isLoading: ordersLoading,
    mutate: reloadOrders,
  } = useRequestCache<Invoice[]>(
    userId ? `/api/invoices?userId=${userId}&limit=50` : null,
    fetcher,
    {
      revalidateOnFocus: false,
      keepPreviousData: true,
    },
  );

  const sortedOrders = useMemo(() => {
    if (!orders) {
      return [];
    }
    return [...orders].sort((a, b) => {
      const aTime = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const bTime = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return bTime - aTime;
    });
  }, [orders]);

  const summary = useMemo(() => {
    const source = sortedOrders;
    const totals = {
      all: source.length,
      paid: 0,
      pending: 0,
      refunded: 0,
      canceled: 0,
      saved: 0,
      spent: 0,
    };
    source.forEach((order) => {
      if (order.status === 'paid') {
        totals.paid += 1;
        totals.spent += order.grandTotal ?? 0;
      }
      if (order.status === 'pending' || order.status === 'draft') {
        totals.pending += 1;
      }
      if (order.status === 'refunded') {
        totals.refunded += 1;
      }
      if (order.status === 'canceled') {
        totals.canceled += 1;
      }
      const couponSavings = order.discountTotal ?? 0;
      const variantSavings = (order.lines ?? []).reduce(
        (acc, line) => acc + computeLineOfferSavings(line),
        0,
      );
      totals.saved += couponSavings + variantSavings;
    });
    return totals;
  }, [sortedOrders]);

  const isAuthenticating = authLoading || status === 'idle' || status === 'loading';

  const friendlyName = useMemo(() => {
    const name = [user?.fname, user?.lname].filter(Boolean).join(' ');
    if (name.trim().length > 0) {
      return name.trim();
    }
    if (user?.phone) {
      return `کاربر ${user.phone.slice(-4)}`;
    }
    return 'مهمان عزیز';
  }, [user?.fname, user?.lname, user?.phone]);

  const reorderOrder = useCallback(
    (order: Invoice) => {
      if (order.status === 'pending' || order.status === 'draft') {
        toast.error('برای سفارش‌های نهایی‌نشده امکان خرید مجدد وجود ندارد.');
        return;
      }
      if (order.status === 'canceled') {
        toast.error('سفارش لغوشده را مستقیم نمی‌توان دوباره به سبد برگرداند.');
        return;
      }

      let added = 0;
      let skipped = 0;

      (order.lines ?? []).forEach((line) => {
        const cartLine = mapInvoiceLineToCartLine(line);
        if (!cartLine) {
          skipped += 1;
          return;
        }
        if (cartLine.priceModel === 'per_unit') {
          addPerUnitLine(cartLine, cartLine.requestedQty ?? 1, cartLine.requestedUnit);
        } else {
          addFixedLine(cartLine, cartLine.qty ?? 1);
        }
        added += 1;
      });

      if (added > 0) {
        toast.success(`${added} قلم از سفارش ${order.number} دوباره به سبد اضافه شد.`);
      }
      if (added === 0) {
        toast.error('هیچ قلم قابل بازگشتی در این سفارش پیدا نشد.');
      } else if (skipped > 0) {
        toast.warning(`${skipped} قلم به‌دلیل ناقص بودن اطلاعات قابل افزودن نبود.`);
      } else {
        toast.message('برای ادامه، موجودی و قیمت نهایی در سبد خرید دوباره بررسی می‌شود.');
      }
    },
    [addFixedLine, addPerUnitLine],
  );

  return {
    user,
    status,
    authLoading,
    openLogin,
    invoiceToPrint,
    setInvoiceToPrint,
    copiedOrderId,
    setCopiedOrderId,
    printRef,
    handlePrintInvoice,
    downloadInvoice,
    copyAddress,
    itemsCount,
    siteInfo,
    userId,
    orders,
    error,
    ordersLoading,
    reloadOrders,
    sortedOrders,
    summary,
    isAuthenticating,
    friendlyName,
    reorderOrder,
  };
}
