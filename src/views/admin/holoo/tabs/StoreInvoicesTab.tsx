'use client';
import { useStoreInvoicesTabController } from './StoreInvoicesTab.store-invoices-tab-controller';
import { renderStoreInvoicesTab } from './StoreInvoicesTab.store-invoices-tab-view';

import { useCallback, useEffect, useState } from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import { CheckCircleRounded, SyncRounded } from '@mui/icons-material';
import { toast } from 'sonner';
import type { StoreInvoice, StoreInvoiceType } from '../types';
import { api, tomanAmount, faDate } from '../utils';
import { SearchBar } from '../components';

export function StoreInvoicesTab() {
  const model = useStoreInvoicesTabController();
  return renderStoreInvoicesTab(model);
}

/** Read-only dialog showing an invoice's line items. All prices are تومان. */
export function InvoiceDetailDialog({
  invoice,
  onClose,
}: {
  invoice: StoreInvoice | null;
  onClose: () => void;
}) {
  return (
    <Dialog open={Boolean(invoice)} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>
        اقلام فاکتور {invoice?.number ?? ''}
        {invoice?.customer ? ` — ${invoice.customer}` : ''}
      </DialogTitle>
      <DialogContent dividers>
        {!invoice?.lines?.length ? (
          <Typography color="text.secondary" textAlign="center" py={3}>
            قلمی ثبت نشده است.
          </Typography>
        ) : (
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow sx={{ '& th': { fontWeight: 700 } }}>
                  <TableCell>کالا</TableCell>
                  <TableCell align="center">تعداد</TableCell>
                  <TableCell align="left">قیمت واحد (تومان)</TableCell>
                  <TableCell align="left">جمع قلم (تومان)</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {invoice.lines.map((l, i) => (
                  <TableRow key={i} hover>
                    <TableCell>{l.title}</TableCell>
                    <TableCell align="center">{l.qty.toLocaleString('fa-IR')}</TableCell>
                    <TableCell align="left">
                      {l.unitPrice > 0 ? tomanAmount(l.unitPrice) : '—'}
                    </TableCell>
                    <TableCell align="left">
                      {l.lineTotal > 0 ? tomanAmount(l.lineTotal) : '—'}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
        {invoice && (
          <Stack spacing={0.5} mt={2} alignItems="flex-end">
            {invoice.shippingTotal > 0 && (
              <Typography variant="body2" color="text.secondary">
                هزینه ارسال: {tomanAmount(invoice.shippingTotal)} تومان
              </Typography>
            )}
            {invoice.discountTotal > 0 && (
              <Typography variant="body2" color="text.secondary">
                تخفیف: {tomanAmount(invoice.discountTotal)} تومان
              </Typography>
            )}
            <Typography variant="subtitle2" fontWeight={700}>
              مبلغ کل: {tomanAmount(invoice.amount)} تومان
            </Typography>
            {invoice.type === 'marketplace' && (
              <Typography variant="caption" color="text.secondary">
                در سفارش‌های مارکت‌پلیس قیمت تک‌تک اقلام ذخیره نمی‌شود؛ فقط تعداد و مبلغ کل سفارش
                موجود است.
              </Typography>
            )}
          </Stack>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>بستن</Button>
      </DialogActions>
    </Dialog>
  );
}

export function SyncInvoicePanel({ disabled }: { disabled: boolean }) {
  const [invoiceId, setInvoiceId] = useState('');
  const [busy, setBusy] = useState(false);

  async function post(endpoint: string, successMsg: string) {
    if (!invoiceId.trim()) return;
    setBusy(true);
    try {
      const res = await api<{ ok: boolean; erpcode?: string; skipped?: string }>(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ invoiceId: invoiceId.trim() }),
      });
      if (res.ok) toast.success(`${successMsg} (ErpCode: ${res.erpcode})`);
      else toast.warning(`انجام نشد: ${res.skipped}`);
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }

  function sync() {
    return post('/api/holoo/sync-invoice', 'فاکتور در هلو ثبت شد');
  }

  function resync() {
    if (
      !window.confirm(
        'این کار فاکتور قبلی در هلو را با یک «برگشت از فروش» ابطال می‌کند و ' +
          'فاکتور فروش جدید با مقادیر فعلی ثبت می‌کند. ادامه می‌دهید؟',
      )
    )
      return;
    return post('/api/holoo/resync-invoice', 'فاکتور اصلاح و دوباره ثبت شد');
  }

  return (
    <Card variant="outlined" sx={{ mb: 3 }}>
      <CardContent>
        <Typography fontWeight={600} mb={0.5}>
          ثبت دستی فاکتور فروشگاه در هلو
        </Typography>
        <Typography variant="body2" color="text.secondary" mb={2}>
          شناسه (id) فاکتور پرداخت‌شده فروشگاه را وارد کنید تا به‌صورت فاکتور فروش در هلو ثبت شود
          (برای تلاش مجدد فاکتورهایی که خودکار ثبت نشده‌اند).
        </Typography>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
          <TextField
            size="small"
            fullWidth
            placeholder="Invoice ID"
            value={invoiceId}
            onChange={(e) => setInvoiceId(e.target.value)}
            disabled={disabled || busy}
          />
          <Button
            variant="contained"
            startIcon={busy ? <CircularProgress size={16} color="inherit" /> : <SyncRounded />}
            onClick={sync}
            disabled={disabled || busy || !invoiceId.trim()}
          >
            ثبت در هلو
          </Button>
          <Button
            variant="outlined"
            color="warning"
            onClick={resync}
            disabled={disabled || busy || !invoiceId.trim()}
          >
            اصلاح و ارسال مجدد
          </Button>
        </Stack>
        <Typography variant="caption" color="text.secondary" mt={1} display="block">
          «اصلاح و ارسال مجدد» برای فاکتوری که قبلاً در هلو ثبت شده: ابتدا با یک برگشت از فروش ابطال
          و سپس با مقادیر فعلی دوباره ثبت می‌شود.
        </Typography>
      </CardContent>
    </Card>
  );
}
