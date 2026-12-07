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

import type { useSalesDocsTabController } from './SalesDocsTab.sales-docs-tab-controller';

type Model = ReturnType<typeof useSalesDocsTabController>;

export function renderSalesDocsTab(model: Model) {
  const {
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
  } = model;
  return (
    <Stack spacing={2} sx={{ maxWidth: 900 }}>
      <Stack direction="row" spacing={1}>
        {(['invoice', 'preinvoice', 'order'] as const).map((k) => (
          <Chip
            key={k}
            label={labels[k]}
            color={kind === k ? 'primary' : 'default'}
            variant={kind === k ? 'filled' : 'outlined'}
            onClick={() => setKind(k)}
          />
        ))}
      </Stack>

      <TextField
        size="small"
        label="شناسه طرف‌حساب در هلو (customererpcode)"
        value={customer}
        onChange={(e) => setCustomer(e.target.value)}
        helperText="ErpCode طرف‌حساب — از تب «طرف‌حساب‌ها» قابل دریافت است"
      />

      {kind === 'invoice' && (
        <Card variant="outlined">
          <CardContent>
            <Stack spacing={1.5}>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
                <TextField
                  size="small"
                  fullWidth
                  select
                  SelectProps={{ native: true }}
                  label="نوع فاکتور"
                  value={inv.type}
                  onChange={(e) => setInv({ ...inv, type: e.target.value })}
                >
                  <option value="1">فروش</option>
                  <option value="2">برگشت از فروش</option>
                  <option value="3">خرید</option>
                  <option value="4">برگشت از خرید</option>
                </TextField>
                <TextField
                  size="small"
                  fullWidth
                  label="مبلغ نسیه (ریال)"
                  type="number"
                  value={inv.Nesiyeh}
                  onChange={(e) => setInv({ ...inv, Nesiyeh: e.target.value })}
                />
                <TextField
                  size="small"
                  fullWidth
                  label="تخفیف (ریال)"
                  type="number"
                  value={inv.Discount}
                  onChange={(e) => setInv({ ...inv, Discount: e.target.value })}
                />
              </Stack>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
                <TextField
                  size="small"
                  fullWidth
                  label="مبلغ نقد"
                  type="number"
                  value={inv.Cash}
                  onChange={(e) => setInv({ ...inv, Cash: e.target.value })}
                />
                <TextField
                  size="small"
                  fullWidth
                  label="سرفصل صندوق"
                  value={inv.CashSarfasl}
                  onChange={(e) => setInv({ ...inv, CashSarfasl: e.target.value })}
                />
                <TextField
                  size="small"
                  fullWidth
                  label="مبلغ کارت‌خوان"
                  type="number"
                  value={inv.Bank}
                  onChange={(e) => setInv({ ...inv, Bank: e.target.value })}
                />
                <TextField
                  size="small"
                  fullWidth
                  label="سرفصل بانک"
                  value={inv.BankSarfasl}
                  onChange={(e) => setInv({ ...inv, BankSarfasl: e.target.value })}
                />
              </Stack>
              <Typography variant="caption" color="text.secondary">
                طبق هلو، جمعِ نقد+کارت‌خوان+نسیه باید با جمعِ فاکتور پس از تخفیف برابر باشد.
              </Typography>
            </Stack>
          </CardContent>
        </Card>
      )}

      <Typography fontWeight={700}>اقلام سند</Typography>
      {lines.map((l, i) => (
        <Stack key={i} direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems="center">
          <TextField
            size="small"
            fullWidth
            label="شناسه کالا (ProductErpCode)"
            value={l.ProductErpCode}
            onChange={(e) => setLine(i, { ProductErpCode: e.target.value })}
          />
          <TextField
            size="small"
            label="تعداد"
            type="number"
            value={l.few}
            onChange={(e) => setLine(i, { few: e.target.value })}
            sx={{ width: { sm: 110 } }}
          />
          <TextField
            size="small"
            label="قیمت (ریال)"
            type="number"
            value={l.price}
            onChange={(e) => setLine(i, { price: e.target.value })}
            sx={{ width: { sm: 160 } }}
          />
          {lines.length > 1 && (
            <Button
              size="small"
              color="error"
              onClick={() => setLines((p) => p.filter((_, j) => j !== i))}
            >
              حذف
            </Button>
          )}
        </Stack>
      ))}
      <Box>
        <Button
          size="small"
          onClick={() => setLines((p) => [...p, { ProductErpCode: '', few: '1', price: '' }])}
        >
          + افزودن قلم
        </Button>
      </Box>

      {result && <Alert severity="success">{result}</Alert>}

      <Stack direction="row" justifyContent="flex-end">
        <Button
          variant="contained"
          onClick={submit}
          disabled={saving}
          startIcon={saving ? <CircularProgress size={16} color="inherit" /> : undefined}
        >
          ثبت {labels[kind]} در هلو
        </Button>
      </Stack>
    </Stack>
  );
}
