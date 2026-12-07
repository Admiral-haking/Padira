'use client';

import { Container, Stack, Tab, Tabs, Typography } from '@mui/material';
import TrendingUpRoundedIcon from '@mui/icons-material/TrendingUpRounded';
import { useState } from 'react';
import OverviewTab from './tabs/OverviewTab';
import SalesReportsTab from './tabs/SalesReportsTab';
import AccountingTab from './tabs/AccountingTab';

// ─── Main Component ──────────────────────────────────────────────────────────

export default function InsightDashboard({ vendorId }: { vendorId: string }) {
  const [tab, setTab] = useState<'overview' | 'reports' | 'accounting'>('overview');

  return (
    <Container maxWidth={false} sx={{ my: 4, px: { xs: 1, md: 3 } }}>
      <Stack direction="row" alignItems="center" gap={1.5} sx={{ mb: 2 }}>
        <TrendingUpRoundedIcon color="primary" />
        <Typography variant="h6" fontWeight={800}>
          آمار و گزارش‌گیری
        </Typography>
      </Stack>

      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 3 }}>
        <Tab value="overview" label="خلاصه و روند" />
        <Tab value="reports" label="گزارش فروش محصولات" />
        <Tab value="accounting" label="حسابداری و مالی" />
      </Tabs>

      {tab === 'overview' && <OverviewTab vendorId={vendorId} />}
      {tab === 'reports' && <SalesReportsTab vendorId={vendorId} />}
      {tab === 'accounting' && <AccountingTab vendorId={vendorId} />}
    </Container>
  );
}
