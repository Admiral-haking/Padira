import { cookies } from 'next/headers';
import { Code2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
    <main className="max-w-full overflow-x-hidden p-4 sm:p-6 lg:p-8">
      <div className="space-y-6">
        <header className="flex min-w-0 flex-col items-start gap-3 sm:flex-row sm:items-center">
          <Code2 aria-hidden="true" className="size-6 text-primary" />
          <h1 className="text-2xl font-extrabold sm:text-3xl">توسعه دهنده</h1>
          <Badge variant={unlocked ? 'default' : 'secondary'}>{unlocked ? 'باز' : 'قفل'}</Badge>
        </header>

        {!unlocked ? (
          <Card className="max-w-[520px] gap-4 rounded-2xl shadow-none">
            <CardHeader>
              <CardTitle className="text-lg font-bold">ورود به بخش توسعه دهنده</CardTitle>
            </CardHeader>
            <CardContent>
              <UnlockForm nextPath={nextPath} />
            </CardContent>
          </Card>
        ) : (
          <DeveloperTabs
            paymentGatewayControls={paymentGatewayControls}
            customerMonitoringEnabled={customerMonitoringEnabled}
            marketplaceStockRestoreEnabled={marketplaceStockRestoreEnabled}
            pages={developerProtectedPages}
          />
        )}
      </div>
    </main>
  );
}
