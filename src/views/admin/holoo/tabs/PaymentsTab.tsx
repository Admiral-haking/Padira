'use client';

import { useState } from 'react';
import {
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

export function PaymentsTab() {
  const [kind, setKind] = useState<'receive' | 'havaleh'>('receive');
  const [form, setForm] = useState({
    customersarfasl: '',
    cash: '',
    cashsarfasl: '',
    bank: '',
    banksarfasl: '',
    discount: '',
    comment: '',
  });
  const [saving, setSaving] = useState(false);

  async function save() {
    if (!form.customersarfasl.trim()) {
      toast.error('سرفصل طرف‌حساب الزامی است');
      return;
    }
    setSaving(true);
    try {
      const res = await api<{ success: boolean; ErpCode?: string; ReturnParam1?: string }>(
        '/api/holoo/payments',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            kind,
            customersarfasl: form.customersarfasl.trim(),
            cash: form.cash ? Number(form.cash) : undefined,
            cashsarfasl: form.cashsarfasl.trim() || undefined,
            bank: form.bank ? Number(form.bank) : undefined,
            banksarfasl: form.banksarfasl.trim() || undefined,
            discount: form.discount ? Number(form.discount) : undefined,
            comment: form.comment.trim() || undefined,
          }),
        },
      );
      toast.success(`سند ثبت شد (شماره: ${res.ReturnParam1 || res.ErpCode})`);
      setForm({
        customersarfasl: '',
        cash: '',
        cashsarfasl: '',
        bank: '',
        banksarfasl: '',
        discount: '',
        comment: '',
      });
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Stack spacing={2} sx={{ maxWidth: 720 }}>
      <Stack direction="row" spacing={1}>
        <Chip
          label="دریافت از طرف‌حساب"
          color={kind === 'receive' ? 'primary' : 'default'}
          variant={kind === 'receive' ? 'filled' : 'outlined'}
          onClick={() => setKind('receive')}
        />
        <Chip
          label="حواله طرف‌حساب"
          color={kind === 'havaleh' ? 'primary' : 'default'}
          variant={kind === 'havaleh' ? 'filled' : 'outlined'}
          onClick={() => setKind('havaleh')}
        />
      </Stack>
      <Typography variant="body2" color="text.secondary">
        {kind === 'receive'
          ? 'ثبت سند دریافت وجه از طرف‌حساب (نقد و/یا بانک).'
          : 'ثبت سند حواله/پرداخت به طرف‌حساب از طریق بانک.'}
      </Typography>
      <Card variant="outlined">
        <CardContent>
          <Stack spacing={1.5}>
            <TextField
              size="small"
              fullWidth
              label="سرفصل طرف‌حساب (customersarfasl) *"
              value={form.customersarfasl}
              onChange={(e) => setForm({ ...form, customersarfasl: e.target.value })}
              helperText="کد سرفصل طرف‌حساب در درخت حسابداری هلو"
            />
            {kind === 'receive' && (
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
                <TextField
                  size="small"
                  fullWidth
                  label="مبلغ نقد (ریال)"
                  type="number"
                  value={form.cash}
                  onChange={(e) => setForm({ ...form, cash: e.target.value })}
                />
                <TextField
                  size="small"
                  fullWidth
                  label="سرفصل صندوق"
                  value={form.cashsarfasl}
                  onChange={(e) => setForm({ ...form, cashsarfasl: e.target.value })}
                />
              </Stack>
            )}
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
              <TextField
                size="small"
                fullWidth
                label={`مبلغ بانک (ریال)${kind === 'havaleh' ? ' *' : ''}`}
                type="number"
                value={form.bank}
                onChange={(e) => setForm({ ...form, bank: e.target.value })}
              />
              <TextField
                size="small"
                fullWidth
                label={`سرفصل بانک${kind === 'havaleh' ? ' *' : ''}`}
                value={form.banksarfasl}
                onChange={(e) => setForm({ ...form, banksarfasl: e.target.value })}
              />
            </Stack>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
              <TextField
                size="small"
                fullWidth
                label="تخفیف (ریال)"
                type="number"
                value={form.discount}
                onChange={(e) => setForm({ ...form, discount: e.target.value })}
              />
              <TextField
                size="small"
                fullWidth
                label="توضیحات"
                value={form.comment}
                onChange={(e) => setForm({ ...form, comment: e.target.value })}
              />
            </Stack>
            <Stack direction="row" justifyContent="flex-end">
              <Button
                variant="contained"
                onClick={save}
                disabled={saving}
                startIcon={saving ? <CircularProgress size={16} color="inherit" /> : undefined}
              >
                ثبت سند
              </Button>
            </Stack>
          </Stack>
        </CardContent>
      </Card>
    </Stack>
  );
}
