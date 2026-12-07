'use client';

import { axiosRequest } from '@/utils/axios-request';
import { Box, Button, Chip, IconButton, Stack, Typography } from '@mui/material';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import ErrorOutlineRoundedIcon from '@mui/icons-material/ErrorOutlineRounded';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { summarizeErrorMessage } from '@/views/admin/error-logs/error-logs-helpers';

type DigikalaErrorLog = {
  id: string;
  level: string;
  source: string;
  message: string;
  statusCode?: number;
  createdAt: string;
};

const REFRESH_MS = 60_000;

function relativeTime(iso: string) {
  const then = new Date(iso).getTime();
  if (!Number.isFinite(then)) return '';
  const seconds = Math.max(0, Math.round((Date.now() - then) / 1000));
  if (seconds < 60) return 'همین حالا';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes.toLocaleString('fa-IR')} دقیقه پیش`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours.toLocaleString('fa-IR')} ساعت پیش`;
  return new Intl.DateTimeFormat('fa-IR', { dateStyle: 'short' }).format(new Date(then));
}

/**
 * Lightweight strip of recent open Digikala errors.
 *
 * Digikala rejects a request with the actionable reason in the response body
 * (e.g. «قیمت فروش باید در بازه قیمت مرجع باشد»). The operator should see that
 * reason while working in the panel instead of discovering it later in the log
 * page, so this fetches a projected five-row feed at a conservative interval
 * and surfaces the newest unresolved Digikala failures with their HTTP status.
 */
export default function DigikalaLiveErrors() {
  const [items, setItems] = useState<DigikalaErrorLog[]>([]);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let controller: AbortController | undefined;

    const schedule = () => {
      if (!stopped && document.visibilityState === 'visible') {
        if (timer) clearTimeout(timer);
        timer = setTimeout(load, REFRESH_MS);
      }
    };
    const load = async () => {
      controller?.abort();
      controller = new AbortController();
      try {
        const response = await axiosRequest('/api/admin/error-logs/digikala-live', {
          credentials: 'include',
          headers: { Accept: 'application/json' },
          signal: controller.signal,
          timeoutMs: 5_000,
        });
        const json = response.ok ? await response.json() : null;
        if (!stopped) setItems((json?.data ?? []) as DigikalaErrorLog[]);
      } catch {
        // This banner is diagnostic and must never make the operational panel unusable.
      } finally {
        schedule();
      }
    };
    const onVisibilityChange = () => {
      if (timer) clearTimeout(timer);
      if (document.visibilityState === 'hidden') controller?.abort();
      else void load();
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    if (document.visibilityState === 'visible') void load();
    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
      controller?.abort();
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  if (!items.length || hidden) return null;

  return (
    <Box
      sx={{
        mb: 1.5,
        p: 1.25,
        border: 1,
        borderColor: 'error.light',
        borderRadius: 2,
        bgcolor: 'rgba(var(--mui-palette-error-mainChannel) / 0.06)',
      }}
    >
      <Stack direction="row" alignItems="center" gap={1} sx={{ mb: 0.75 }}>
        <ErrorOutlineRoundedIcon color="error" fontSize="small" />
        <Typography variant="subtitle2" fontWeight={700} color="error.main">
          آخرین خطاهای دیجی‌کالا
        </Typography>
        <Box flex="1 1 auto" />
        <Button
          size="small"
          variant="text"
          color="error"
          component={Link}
          href="/admin/error-logs?source=digikala&resolved=false"
        >
          مشاهده همه
        </Button>
        <IconButton size="small" onClick={() => setHidden(true)} aria-label="بستن">
          <CloseRoundedIcon fontSize="small" />
        </IconButton>
      </Stack>
      <Stack spacing={0.75}>
        {items.map((item) => (
          <Stack
            key={item.id}
            direction={{ xs: 'column', sm: 'row' }}
            alignItems={{ xs: 'flex-start', sm: 'center' }}
            gap={1}
          >
            <Chip size="small" color="error" variant="outlined" label={item.source} />
            {item.statusCode ? (
              <Chip size="small" variant="outlined" label={`HTTP ${item.statusCode}`} />
            ) : null}
            <Typography
              variant="body2"
              title={item.message}
              sx={{
                flex: 1,
                minWidth: 0,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {summarizeErrorMessage(item.message)}
            </Typography>
            <Typography variant="caption" color="text.secondary" sx={{ whiteSpace: 'nowrap' }}>
              {relativeTime(item.createdAt)}
            </Typography>
          </Stack>
        ))}
      </Stack>
    </Box>
  );
}
