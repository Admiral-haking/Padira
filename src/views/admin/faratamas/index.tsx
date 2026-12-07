'use client';

import {
  Alert,
  Box,
  Card,
  CardContent,
  Chip,
  Container,
  Divider,
  Stack,
  Tab,
  Tabs,
  Typography,
} from '@mui/material';
import { useCallback, useEffect, useState } from 'react';

import { axiosRequest, safeJson } from '@/utils/axios-request';
import { FaratamasCallList, FaratamasJsonPanel, type CallItem } from './faratamas-call-list';

export default function FaratamasView() {
  const [tab, setTab] = useState(0);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [calls, setCalls] = useState<CallItem[]>([]);
  const [live, setLive] = useState<unknown>(null);
  const [extensions, setExtensions] = useState<unknown>(null);
  const [warning, setWarning] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [configured, setConfigured] = useState<boolean | null>(null);

  const loadCalls = useCallback(async () => {
    setLoading(true);
    setError('');
    setWarning('');
    try {
      const params = new URLSearchParams({ limit: '50' });
      if (from.trim()) params.set('from', from.trim());
      if (to.trim()) params.set('to', to.trim());
      const response = await axiosRequest(`/api/admin/faratamas/calls?${params}`, {
        credentials: 'include',
        cache: 'no-store',
      });
      const payload = await safeJson<{
        items?: CallItem[];
        warning?: string;
        error?: string;
      }>(response);
      if (!response.ok) throw new Error(payload.error || 'دریافت تماس‌ها ناموفق بود.');
      setCalls(payload.items ?? []);
      setWarning(payload.warning ?? '');
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'دریافت تماس‌ها ناموفق بود.');
    } finally {
      setLoading(false);
    }
  }, [from, to]);

  useEffect(() => {
    void axiosRequest('/api/admin/faratamas/status', { credentials: 'include' })
      .then((response) => safeJson<{ data?: { apiConfigured?: boolean } }>(response))
      .then((payload) => setConfigured(payload.data?.apiConfigured === true))
      .catch(() => setConfigured(false));
    void loadCalls();
  }, [loadCalls]);

  async function loadSecondary(view: 'live' | 'extensions') {
    setLoading(true);
    setError('');
    try {
      const endpoint =
        view === 'live' ? '/api/admin/faratamas/live-calls' : '/api/admin/faratamas/extensions';
      const response = await axiosRequest(endpoint, { credentials: 'include', cache: 'no-store' });
      const payload = await safeJson<{
        data?: unknown;
        extensions?: unknown;
        stats?: unknown;
        error?: string;
      }>(response);
      if (!response.ok) throw new Error(payload.error || 'دریافت اطلاعات فراتماس ناموفق بود.');
      if (view === 'live') setLive(payload.data ?? []);
      else setExtensions({ extensions: payload.extensions, stats: payload.stats });
    } catch (loadError) {
      setError(
        loadError instanceof Error ? loadError.message : 'دریافت اطلاعات فراتماس ناموفق بود.',
      );
    } finally {
      setLoading(false);
    }
  }

  function changeTab(_: unknown, value: number) {
    setTab(value);
    if (value === 1 && live === null) void loadSecondary('live');
    if (value === 2 && extensions === null) void loadSecondary('extensions');
  }

  return (
    <Container maxWidth="xl" sx={{ py: { xs: 2, md: 4 } }}>
      <Stack spacing={2.5}>
        <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" gap={2}>
          <Box>
            <Typography variant="h4" fontWeight={800}>
              تماس‌های فراتماس
            </Typography>
            <Typography color="text.secondary" sx={{ mt: 0.5 }}>
              گزارش تماس، تماس‌های زنده، داخلی‌ها و ضبط‌ها؛ کلید API فقط روی سرور نگهداری می‌شود.
            </Typography>
          </Box>
          <Chip
            color={configured ? 'success' : 'warning'}
            label={configured ? 'اتصال تنظیم شده' : 'نیازمند تنظیم env'}
          />
        </Stack>
        {!configured && (
          <Alert severity="warning">
            برای فعال‌شدن خواندن داده‌ها، متغیرهای <code>FARATAMAS_API_KEY</code> و{' '}
            <code>FARATAMAS_WEBHOOK_SECRET</code> را فقط در secret store سرور تنظیم کنید.
          </Alert>
        )}
        {warning && <Alert severity="info">{warning}</Alert>}
        {error && <Alert severity="error">{error}</Alert>}
        <Card>
          <Tabs value={tab} onChange={changeTab} variant="scrollable" allowScrollButtonsMobile>
            <Tab label="تماس‌ها" />
            <Tab label="تماس‌های زنده" />
            <Tab label="داخلی‌ها" />
          </Tabs>
          <Divider />
          <CardContent>
            {tab === 0 && (
              <FaratamasCallList
                calls={calls}
                from={from}
                to={to}
                loading={loading}
                onFromChange={setFrom}
                onToChange={setTo}
                onRefresh={() => void loadCalls()}
              />
            )}
            {tab === 1 && <FaratamasJsonPanel value={live} fallback={[]} />}
            {tab === 2 && <FaratamasJsonPanel value={extensions} fallback={{}} />}
          </CardContent>
        </Card>
      </Stack>
    </Container>
  );
}
