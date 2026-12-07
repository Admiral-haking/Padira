'use client';

import { useState } from 'react';
import { Box, Paper, Stack, Tab, Tabs, Typography } from '@mui/material';
import type { developerProtectedPages } from '@/lib/developer-access';
import type { PaymentGatewayControl } from '@/services/payments/paymentGatewayControls';
import MonitoringControlForm from './monitoring-control-form';
import MarketplaceStockRestoreForm from './marketplace-stock-restore-form';
import PaymentGatewayControlForm from './payment-gateway-control-form';
import { DeveloperToolsLinks } from './developer-tools-links';
import { DeveloperTabPanel } from './developer-tab-panel';

type DeveloperTab = 'payments' | 'monitoring' | 'inventory' | 'tools';

interface DeveloperTabsProps {
  paymentGatewayControls: PaymentGatewayControl[];
  customerMonitoringEnabled: boolean;
  marketplaceStockRestoreEnabled: boolean;
  pages: typeof developerProtectedPages;
}

export default function DeveloperTabs({
  paymentGatewayControls,
  customerMonitoringEnabled,
  marketplaceStockRestoreEnabled,
  pages,
}: DeveloperTabsProps) {
  const [tab, setTab] = useState<DeveloperTab>('payments');

  return (
    <Paper variant="outlined" sx={{ borderRadius: 2, overflow: 'hidden', maxWidth: '100%' }}>
      <Box
        sx={{
          px: { xs: 0.5, sm: 1, md: 2 },
          borderBottom: '1px solid',
          borderColor: 'divider',
          maxWidth: '100%',
        }}
      >
        <Tabs
          value={tab}
          onChange={(_, value: DeveloperTab) => setTab(value)}
          variant="scrollable"
          allowScrollButtonsMobile
          scrollButtons="auto"
          sx={{
            minHeight: 44,
            '& .MuiTabs-scroller': { overflowX: 'auto !important' },
            '& .MuiTab-root': {
              minHeight: 44,
              minWidth: { xs: 'max-content', sm: 160 },
              px: { xs: 1.25, sm: 2 },
              whiteSpace: 'nowrap',
            },
          }}
        >
          <Tab value="payments" label="درگاه های پرداخت" />
          <Tab value="monitoring" label="مانیتورینگ کاربران" />
          <Tab value="inventory" label="محافظت موجودی" />
          <Tab value="tools" label="ابزارهای توسعه دهنده" />
        </Tabs>
      </Box>

      <Box sx={{ p: { xs: 1.5, sm: 2, md: 3 }, minWidth: 0 }}>
        <DeveloperTabPanel value="payments" active={tab}>
          <Stack spacing={2}>
            <Box>
              <Typography variant="h6" fontWeight={800}>
                کنترل درگاه های پرداخت
              </Typography>
              <Typography variant="body2" color="text.secondary">
                نمایش در سبد خرید و امکان استفاده واقعی از هر درگاه را جداگانه کنترل کنید.
              </Typography>
            </Box>
            <PaymentGatewayControlForm controls={paymentGatewayControls} />
          </Stack>
        </DeveloperTabPanel>

        <DeveloperTabPanel value="monitoring" active={tab}>
          <Stack spacing={2}>
            <Box>
              <Typography variant="h6" fontWeight={800}>
                کنترل مانیتورینگ مشتریان
              </Typography>
              <Typography variant="body2" color="text.secondary">
                ثبت رفتار بازدیدکننده ها و داده های داشبورد مانیتورینگ را کنترل کنید.
              </Typography>
            </Box>
            <MonitoringControlForm enabled={customerMonitoringEnabled} />
          </Stack>
        </DeveloperTabPanel>

        <DeveloperTabPanel value="inventory" active={tab}>
          <Stack spacing={2}>
            <Box>
              <Typography variant="h6" fontWeight={800}>
                محافظت از موجودی دیجی‌کالا
              </Typography>
              <Typography variant="body2" color="text.secondary">
                تغییرات خارج از سیستم را با موجودی مورد انتظار فروشگاه تطبیق می‌دهد.
              </Typography>
            </Box>
            <MarketplaceStockRestoreForm enabled={marketplaceStockRestoreEnabled} />
          </Stack>
        </DeveloperTabPanel>

        <DeveloperTabPanel value="tools" active={tab}>
          <DeveloperToolsLinks pages={pages} />
        </DeveloperTabPanel>
      </Box>
    </Paper>
  );
}
