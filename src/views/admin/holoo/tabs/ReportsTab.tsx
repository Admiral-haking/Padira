'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  CircularProgress,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { RefreshRounded } from '@mui/icons-material';
import { toast } from 'sonner';
import type { HReport } from '../types';
import { api, compactToman } from '../utils';
import { MiniReport, SimpleTable } from '../components';

export function ReportsTab() {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<Record<string, HReport[]>>({});

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const today = new Date().toISOString().slice(0, 10);
      const yearAgo = new Date(Date.now() - 365 * 864e5).toISOString().slice(0, 10);
      const dated = new Set([
        'maxSelFewProduct',
        'maxSelPriceProduct',
        'minSelFewProduct',
        'minSelPriceProduct',
      ]);
      const types = [
        'cash',
        'account',
        'maxBedCustomer',
        'maxBesCustomer',
        'maxFewProduct',
        'minFewProduct',
        'maxSelFewProduct',
        'maxSelPriceProduct',
        'minSelFewProduct',
        'minSelPriceProduct',
      ];
      const results = await Promise.all(
        types.map(async (t) => {
          try {
            const params = new URLSearchParams({ type: t });
            if (t.startsWith('max') || t.startsWith('min')) params.set('count', '8');
            if (dated.has(t)) {
              params.set('date.from', yearAgo);
              params.set('date.to', today);
            }
            const res = await api<{ data: { report?: HReport[] } }>(
              `/api/holoo/reports?${params.toString()}`,
            );
            return [t, res.data?.report ?? []] as const;
          } catch {
            return [t, [] as HReport[]] as const;
          }
        }),
      );
      setData(Object.fromEntries(results));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return (
      <Box textAlign="center" py={5}>
        <CircularProgress size={30} />
      </Box>
    );
  }

  const sum = (rows: HReport[]) => (rows || []).reduce((s, r) => s + Number(r.Price || 0), 0);
  const cashTotal = sum(data.cash);
  const bankTotal = sum(data.account);

  return (
    <Stack spacing={2.5}>
      <Box>
        <Button variant="outlined" size="small" startIcon={<RefreshRounded />} onClick={load}>
          به‌روزرسانی
        </Button>
      </Box>

      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
        <Card
          variant="outlined"
          sx={{ flex: 1, bgcolor: 'rgba(var(--mui-palette-success-mainChannel) / 0.06)' }}
        >
          <CardContent>
            <Typography variant="caption" color="text.secondary">
              مجموع موجودی صندوق‌ها
            </Typography>
            <Typography
              variant="h6"
              fontWeight={800}
              color={cashTotal < 0 ? 'error.main' : 'success.main'}
            >
              {compactToman(cashTotal)} ت
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {(data.cash?.length || 0).toLocaleString('fa-IR')} صندوق
            </Typography>
          </CardContent>
        </Card>
        <Card
          variant="outlined"
          sx={{ flex: 1, bgcolor: 'rgba(var(--mui-palette-primary-mainChannel) / 0.06)' }}
        >
          <CardContent>
            <Typography variant="caption" color="text.secondary">
              مجموع موجودی بانک‌ها
            </Typography>
            <Typography
              variant="h6"
              fontWeight={800}
              color={bankTotal < 0 ? 'error.main' : 'primary.main'}
            >
              {compactToman(bankTotal)} ت
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {(data.account?.length || 0).toLocaleString('fa-IR')} حساب
            </Typography>
          </CardContent>
        </Card>
      </Stack>

      <Stack direction="row" flexWrap="wrap" gap={2}>
        <MiniReport
          title="بدهکارترین طرف‌حساب‌ها"
          rows={data.maxBedCustomer || []}
          value={(r) => `${compactToman(Number(r.Price))} ت`}
          color="error.main"
        />
        <MiniReport
          title="بستانکارترین طرف‌حساب‌ها"
          rows={data.maxBesCustomer || []}
          value={(r) => `${compactToman(Number(r.Price))} ت`}
          color="success.main"
        />
        <MiniReport
          title="بیشترین موجودی کالا"
          rows={data.maxFewProduct || []}
          value={(r) => `${Number(r.Few ?? 0).toLocaleString('fa-IR')} عدد`}
          color="primary.main"
        />
        <MiniReport
          title="کسری / کم‌موجودی کالا"
          rows={data.minFewProduct || []}
          value={(r) => `${Number(r.Few ?? 0).toLocaleString('fa-IR')} عدد`}
          color="error.main"
        />
      </Stack>

      <Stack direction="row" flexWrap="wrap" gap={2}>
        <MiniReport
          title="پرفروش‌ترین کالاها (تعدادی، یک سال اخیر)"
          rows={data.maxSelFewProduct || []}
          value={(r) => `${Number(r.Few ?? 0).toLocaleString('fa-IR')} عدد`}
          color="success.main"
        />
        <MiniReport
          title="پرفروش‌ترین کالاها (مبلغی، یک سال اخیر)"
          rows={data.maxSelPriceProduct || []}
          value={(r) => `${compactToman(Number(r.Price))} ت`}
          color="success.main"
        />
      </Stack>

      <Stack direction="row" flexWrap="wrap" gap={2}>
        <MiniReport
          title="کم‌فروش‌ترین کالاها (تعدادی)"
          rows={data.minSelFewProduct || []}
          value={(r) => `${Number(r.Few ?? 0).toLocaleString('fa-IR')} عدد`}
          color="text.secondary"
        />
        <MiniReport
          title="کم‌فروش‌ترین کالاها (مبلغی)"
          rows={data.minSelPriceProduct || []}
          value={(r) => `${compactToman(Number(r.Price))} ت`}
          color="text.secondary"
        />
      </Stack>

      <Stack direction="row" flexWrap="wrap" gap={2}>
        <MiniReport
          title="موجودی صندوق‌ها"
          rows={data.cash || []}
          value={(r) => `${compactToman(Number(r.Price))} ت`}
        />
        <MiniReport
          title="موجودی بانک‌ها"
          rows={data.account || []}
          value={(r) => `${compactToman(Number(r.Price))} ت`}
        />
      </Stack>

      <ReportQuery />
    </Stack>
  );
}

function ReportQuery() {
  const [type, setType] = useState<'sarfasl' | 'custPay' | 'kardexSarfasl'>('sarfasl');
  const [code, setCode] = useState('');
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(false);

  async function run() {
    setLoading(true);
    try {
      const params = new URLSearchParams({ type });
      if (code.trim()) params.set('code', code.trim());
      if (type === 'kardexSarfasl') params.set('count', '20');
      const res = await api<{
        data: { report?: Record<string, unknown> | Record<string, unknown>[] };
      }>(`/api/holoo/reports?${params.toString()}`);
      const rep = res.data?.report;
      setRows(Array.isArray(rep) ? rep : rep ? [rep] : []);
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setLoading(false);
    }
  }

  const head =
    type === 'kardexSarfasl'
      ? ['کد', 'تاریخ', 'بدهکار', 'بستانکار', 'شرح']
      : type === 'custPay'
        ? ['کد', 'نام', 'مبلغ', 'تاریخ', 'مانده']
        : ['کد', 'نام', 'مبلغ'];
  const toRow = (r: Record<string, unknown>): (string | number)[] =>
    type === 'kardexSarfasl'
      ? [
          String(r.Code ?? ''),
          String(r.Date ?? ''),
          String(r.Bed ?? ''),
          String(r.Bes ?? ''),
          String(r.Comment ?? ''),
        ]
      : type === 'custPay'
        ? [
            String(r.Code ?? ''),
            String(r.Name ?? ''),
            String(r.Price ?? ''),
            String(r.Date ?? ''),
            String(r.Mandeh ?? ''),
          ]
        : [String(r.Code ?? ''), String(r.Name ?? ''), String(r.Price ?? '')];

  return (
    <Card variant="outlined">
      <CardContent>
        <Typography fontWeight={700} mb={1}>
          گزارش‌های پرس‌وجویی
        </Typography>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems={{ sm: 'center' }}>
          <TextField
            size="small"
            select
            SelectProps={{ native: true }}
            label="نوع گزارش"
            value={type}
            onChange={(e) => {
              setType(e.target.value as typeof type);
              setRows([]);
            }}
            sx={{ minWidth: 200 }}
          >
            <option value="sarfasl">سرفصل حسابداری</option>
            <option value="custPay">آخرین پرداختی طرف‌حساب</option>
            <option value="kardexSarfasl">کاردکس سرفصل</option>
          </TextField>
          <TextField
            size="small"
            fullWidth
            label="کد سرفصل/طرف‌حساب"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && run()}
          />
          <Button variant="contained" onClick={run} disabled={loading}>
            {loading ? <CircularProgress size={18} color="inherit" /> : 'اجرا'}
          </Button>
        </Stack>
        <Box mt={1.5}>
          <SimpleTable loading={loading} head={head} rows={rows.map(toRow)} />
        </Box>
      </CardContent>
    </Card>
  );
}
