'use client';

import { useEffect, useState } from 'react';
import { Alert, Box, Button, Divider, Stack } from '@mui/material';
import { RefreshRounded } from '@mui/icons-material';
import { toast } from 'sonner';
import type { HolooInvoice } from '../types';
import { api } from '../utils';
import { SimpleTable } from '../components';

export function InvoicesTab() {
  const [rows, setRows] = useState<HolooInvoice[]>([]);
  const [loading, setLoading] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    try {
      const res = await api<{ invoices: HolooInvoice[]; unavailable?: boolean; note?: string }>(
        `/api/holoo/invoices`,
      );
      setRows(res.invoices || []);
      setNote(res.unavailable ? (res.note ?? 'این گزارش در دسترس نیست.') : null);
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  return (
    <Stack spacing={2}>
      <Box>
        <Button variant="outlined" startIcon={<RefreshRounded />} onClick={load} disabled={loading}>
          بارگذاری فاکتورها
        </Button>
      </Box>
      {note && (
        <Alert severity="info" variant="outlined">
          {note}
        </Alert>
      )}
      <Divider />
      {!note && (
        <SimpleTable
          loading={loading}
          head={['شماره', 'نوع', 'طرف‌حساب', 'تاریخ', 'مبلغ', 'ErpCode']}
          rows={rows.map((i) => [i.Code, i.Type, i.CustomerName, i.Date, i.SumPrice, i.ErpCode])}
        />
      )}
    </Stack>
  );
}

// ─── Reconcile / Health check tab ────────────────────────────────────────────
// Compares the site catalog against Holoo (recovery after a partial 504 batch)
// and fixes gaps via CHUNKED batch calls: small requests, sequential, with a
// progress bar — so a long run never hits a gateway timeout and the user sees
// how far it got. (No background worker needed in serverless Next.js.)
