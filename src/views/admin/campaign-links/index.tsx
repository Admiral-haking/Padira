'use client';

import { useEffect, useState } from 'react';
import { Alert, Container, Paper, Stack, TextField, Typography } from '@mui/material';
import PurchaseLinkPanel from '@/views/admin/labels/components/PurchaseLinkPanel';
import type { LabelSearchResponse } from '@/views/admin/labels/labels-types';
import { axiosRequest } from '@/utils/axios-request';

export default function CampaignLinksView() {
  const [query, setQuery] = useState('');
  const [data, setData] = useState<LabelSearchResponse | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const timer = window.setTimeout(async () => {
      try {
        setError('');
        const params = new URLSearchParams({ limit: '50', page: '1' });
        if (query.trim()) params.set('q', query.trim());
        const response = await axiosRequest(`/api/admin/labels/search?${params}`, {
          credentials: 'include',
        });
        if (!response.ok) throw new Error('دریافت کالاها ناموفق بود.');
        setData((await response.json()) as LabelSearchResponse);
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'خطا در دریافت کالاها.');
      }
    }, 300);
    return () => window.clearTimeout(timer);
  }, [query]);

  return (
    <Container maxWidth="lg" sx={{ py: { xs: 2, md: 4 } }}>
      <Stack spacing={2.5}>
        <Paper
          elevation={0}
          sx={{ p: { xs: 2, md: 3 }, border: 1, borderColor: 'divider', borderRadius: 3 }}
        >
          <Typography variant="h4" fontWeight={900}>
            مدیریت لینک‌های کمپین
          </Typography>
          <Typography color="text.secondary" sx={{ mt: 1 }}>
            لینک‌های قابل ردیابی برای یک یا چند واریانت بسازید، ذخیره کنید و وضعیت آن‌ها را مدیریت
            کنید.
          </Typography>
          <TextField
            fullWidth
            size="small"
            label="جست‌وجوی کالا، SKU یا بارکد"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            sx={{ mt: 2 }}
          />
        </Paper>
        {error && <Alert severity="error">{error}</Alert>}
        <PurchaseLinkPanel items={data?.items ?? []} />
      </Stack>
    </Container>
  );
}
