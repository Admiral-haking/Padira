import { cookies } from 'next/headers';
import { Box, Chip, Paper, Stack, Typography } from '@mui/material';
import CodeRounded from '@mui/icons-material/CodeRounded';
import { buildAdminMetadata } from '@/lib/admin-metadata';
import { getPaymentGatewayControls } from '@/services/payments/paymentGatewayControls';
import {
  isCustomerMonitoringEnabled,
  isExternalMarketplaceStockAutoRestoreEnabled,
} from '@/services/settings/settingsService';
import {
  DEVELOPER_ACCESS_COOKIE,
  isDeveloperPasswordConfigured,
  getDeveloperAccessToken,
  developerProtectedPages,
  isDeveloperProtectedPath,
  safeDeveloperSecretEqual,
} from '@/lib/developer-access';
import { hasDeveloperSession } from '@/lib/developer-session';
import UnlockForm from './unlock-form';
import DeveloperTabs from './developer-tabs';

export async function generateMetadata() {
  return buildAdminMetadata('توسعه دهنده');
}

interface DeveloperPageProps {
  searchParams?: Promise<{
    next?: string;
  }>;
}

export default async function DeveloperPage({ searchParams }: DeveloperPageProps) {
  const params = await searchParams;
  const nextPath =
    params?.next && isDeveloperProtectedPath(params.next) ? params.next : '/admin/developer';
  const cookieStore = await cookies();
  const unlocked =
    (isDeveloperPasswordConfigured() &&
      safeDeveloperSecretEqual(
        cookieStore.get(DEVELOPER_ACCESS_COOKIE)?.value ?? '',
        getDeveloperAccessToken(),
      )) ||
    (await hasDeveloperSession());
  const [paymentGatewayControls, customerMonitoringEnabled, marketplaceStockRestoreEnabled] =
    unlocked
      ? await Promise.all([
          getPaymentGatewayControls(),
          isCustomerMonitoringEnabled(),
          isExternalMarketplaceStockAutoRestoreEnabled(),
        ])
      : [[], true, true];

  return (
    <Box sx={{ p: { xs: 1.5, sm: 2, md: 4 }, maxWidth: '100%', overflowX: 'hidden' }}>
      <Stack spacing={3}>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          alignItems={{ xs: 'flex-start', sm: 'center' }}
          spacing={1.5}
          sx={{ minWidth: 0 }}
        >
          <CodeRounded color="primary" />
          <Typography variant="h4" fontWeight={800}>
            توسعه دهنده
          </Typography>
          <Chip
            size="small"
            label={unlocked ? 'باز' : 'قفل'}
            color={unlocked ? 'success' : 'default'}
          />
        </Stack>

        {!unlocked ? (
          <Paper variant="outlined" sx={{ p: { xs: 2, md: 3 }, borderRadius: 2, maxWidth: 520 }}>
            <Stack spacing={2}>
              <Typography variant="h6" fontWeight={700}>
                ورود به بخش توسعه دهنده
              </Typography>
              <UnlockForm nextPath={nextPath} />
            </Stack>
          </Paper>
        ) : (
          <DeveloperTabs
            paymentGatewayControls={paymentGatewayControls}
            customerMonitoringEnabled={customerMonitoringEnabled}
            marketplaceStockRestoreEnabled={marketplaceStockRestoreEnabled}
            pages={developerProtectedPages}
          />
        )}
      </Stack>
    </Box>
  );
}
