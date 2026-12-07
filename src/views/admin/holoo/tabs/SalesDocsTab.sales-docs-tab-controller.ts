'use client';
import { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { toast } from 'sonner';
import { api } from '../utils';

export function useSalesDocsTabController() {
  const [kind, setKind] = useState<'preinvoice' | 'order' | 'invoice'>('invoice');
  const [customer, setCustomer] = useState('');
  const [lines, setLines] = useState([{ ProductErpCode: '', few: '1', price: '' }]);
  const [inv, setInv] = useState({
    type: '1',
    Cash: '',
    CashSarfasl: '',
    Bank: '',
    BankSarfasl: '',
    Nesiyeh: '',
    Discount: '',
  });
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState<string | null>(null);

  function setLine(
    i: number,
    patch: Partial<{ ProductErpCode: string; few: string; price: string }>,
  ) {
    setLines((p) => p.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  }

  async function submit() {
    if (!customer.trim()) {
      toast.error('شناسه طرف‌حساب (ErpCode) را وارد کنید');
      return;
    }
    const cleanLines = lines
      .filter((l) => l.ProductErpCode.trim() && Number(l.few) > 0)
      .map((l) => ({
        ProductErpCode: l.ProductErpCode.trim(),
        few: Number(l.few),
        price: Number(l.price) || 0,
      }));
    if (!cleanLines.length) {
      toast.error('حداقل یک قلم با شناسه کالا و تعداد لازم است');
      return;
    }
    setSaving(true);
    setResult(null);
    try {
      const payload: Record<string, unknown> = {
        kind,
        customererpcode: customer.trim(),
        lines: cleanLines,
      };
      if (kind === 'invoice') {
        Object.assign(payload, {
          type: Number(inv.type),
          Cash: inv.Cash ? Number(inv.Cash) : undefined,
          CashSarfasl: inv.CashSarfasl || undefined,
          Bank: inv.Bank ? Number(inv.Bank) : undefined,
          BankSarfasl: inv.BankSarfasl || undefined,
          Nesiyeh: inv.Nesiyeh ? Number(inv.Nesiyeh) : undefined,
          Discount: inv.Discount ? Number(inv.Discount) : undefined,
        });
      }
      const res = await api<{ ReturnParam1?: string; ErpCode?: string }>('/api/holoo/documents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const num = res.ReturnParam1 || res.ErpCode || '';
      setResult(`سند ثبت شد — شماره: ${num}`);
      toast.success(`سند ثبت شد (شماره: ${num})`);
      setLines([{ ProductErpCode: '', few: '1', price: '' }]);
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSaving(false);
    }
  }

  const labels = { preinvoice: 'پیش‌فاکتور', order: 'سفارش', invoice: 'فاکتور' };

  return {
    kind,
    setKind,
    customer,
    setCustomer,
    lines,
    setLines,
    inv,
    setInv,
    saving,
    setSaving,
    result,
    setResult,
    setLine,
    submit,
    labels,
  };
}
