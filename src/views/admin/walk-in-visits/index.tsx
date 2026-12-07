'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded';
import DialpadRoundedIcon from '@mui/icons-material/DialpadRounded';
import Link from 'next/link';

import { requestJson } from '@/utils/axios-request';
import SmsCampaignPanel from './sms-campaign-panel';
import KioskMessageEditor from './kiosk-message-editor';
import SmsContactImport from './sms-contact-import';

type Visit = {
  id: string;
  phone: string;
  visitCount: number;
  smsSent: boolean;
  lastVisitAt: string;
};

type Meta = { total: number; page: number; pages: number };

export default function WalkInVisitsView() {
  const [items, setItems] = useState<Visit[]>([]);
  const [meta, setMeta] = useState<Meta>({ total: 0, page: 1, pages: 1 });
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    const params = new URLSearchParams({ page: String(page) });
    if (search.trim()) params.set('q', search.trim());

    const payload = await requestJson<{ data?: Visit[]; meta?: Meta }>(
      `/api/admin/kiosk/visits?${params.toString()}`,
    );

    if (payload?.error) {
      setError(payload.error);
      setItems([]);
    } else {
      setItems(payload?.data ?? []);
      if (payload?.meta) setMeta(payload.meta);
    }
    setLoading(false);
  }, [page, search]);

  useEffect(() => {
    // Debounced so typing a number does not fire a request per keystroke.
    const timer = setTimeout(load, 300);
    return () => clearTimeout(timer);
  }, [load]);

  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        justifyContent="space-between"
        alignItems={{ xs: 'stretch', sm: 'center' }}
        gap={1.5}
        sx={{ mb: 2.5 }}
      >
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 900 }}>
            پنل پیامکی و شماره‌گیر حضوری
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            مدیریت شماره‌های ثبت‌شده، پیام خوشامد و کمپین‌های پیامکی فروشگاه.
          </Typography>
        </Box>

        <Stack direction="row" gap={1} flexWrap="wrap">
          <Button
            component={Link}
            href="/kiosk"
            variant="outlined"
            startIcon={<DialpadRoundedIcon />}
            sx={{ gap: 0.75, '& .MuiButton-startIcon': { m: 0, marginInline: 0 } }}
          >
            باز کردن شماره‌گیر
          </Button>
          <Button
            component="a"
            href="/api/admin/kiosk/visits?format=csv"
            variant="contained"
            color="secondary"
            startIcon={<DownloadRoundedIcon />}
            sx={{ gap: 0.75, '& .MuiButton-startIcon': { m: 0, marginInline: 0 } }}
          >
            خروجی اکسل
          </Button>
        </Stack>
      </Stack>

      <TextField
        size="small"
        fullWidth
        value={search}
        onChange={(event) => {
          setSearch(event.target.value);
          setPage(1);
        }}
        placeholder="جست‌وجوی شماره…"
        inputProps={{ inputMode: 'numeric' }}
        sx={{ mb: 2, maxWidth: 320 }}
      />

      <Paper variant="outlined" sx={{ overflow: 'auto' }}>
        {loading ? (
          <Stack alignItems="center" sx={{ py: 6 }}>
            <CircularProgress size={28} />
          </Stack>
        ) : error ? (
          <Typography color="error" sx={{ p: 3, textAlign: 'center' }}>
            {error}
          </Typography>
        ) : items.length === 0 ? (
          <Typography color="text.secondary" sx={{ p: 4, textAlign: 'center', lineHeight: 2 }}>
            هنوز شماره‌ای ثبت نشده است.
          </Typography>
        ) : (
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>شماره</TableCell>
                <TableCell align="center">دفعات مراجعه</TableCell>
                <TableCell align="center">پیامک</TableCell>
                <TableCell align="left">آخرین مراجعه</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {items.map((visit) => (
                <TableRow key={visit.id} hover>
                  <TableCell sx={{ fontVariantNumeric: 'tabular-nums', fontWeight: 700 }}>
                    <span dir="ltr">{visit.phone}</span>
                  </TableCell>
                  <TableCell align="center">{visit.visitCount}</TableCell>
                  <TableCell align="center">
                    <Chip
                      size="small"
                      label={visit.smsSent ? 'ارسال شد' : 'ارسال نشد'}
                      color={visit.smsSent ? 'success' : 'default'}
                      variant={visit.smsSent ? 'filled' : 'outlined'}
                    />
                  </TableCell>
                  <TableCell align="left">
                    {new Date(visit.lastVisitAt).toLocaleString('fa-IR')}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Paper>

      {meta.pages > 1 && (
        <Stack direction="row" justifyContent="center" alignItems="center" gap={2} sx={{ mt: 2 }}>
          <Button disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
            قبلی
          </Button>
          <Typography variant="body2" color="text.secondary">
            صفحه {meta.page} از {meta.pages} — {meta.total} شماره
          </Typography>
          <Button disabled={page >= meta.pages} onClick={() => setPage((p) => p + 1)}>
            بعدی
          </Button>
        </Stack>
      )}

      {/* The two things an operator does with these numbers: change what the
          kiosk replies to a new one, and send a campaign to the ones already
          collected. Both live under the list they act on. */}
      <Stack gap={2} sx={{ mt: 4 }}>
        <SmsContactImport />
        <KioskMessageEditor />
        <SmsCampaignPanel />
      </Stack>
    </Box>
  );
}
