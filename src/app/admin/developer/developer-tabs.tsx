'use client';

import { useState } from 'react';
import { Card } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { developerProtectedPages } from '@/lib/developer-access';
import type { PaymentGatewayControl } from '@/services/payments/paymentGatewayControls';
import MonitoringControlForm from './monitoring-control-form';
import MarketplaceStockRestoreForm from './marketplace-stock-restore-form';
import PaymentGatewayControlForm from './payment-gateway-control-form';
import { DeveloperToolsLinks } from './developer-tools-links';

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
    <Card className="max-w-full gap-0 overflow-hidden rounded-2xl p-0 shadow-none">
      <Tabs value={tab} onValueChange={(value) => setTab(value as DeveloperTab)} className="gap-0">
        <div className="overflow-x-auto border-b px-2 py-2">
          <TabsList className="h-auto min-w-max justify-start gap-1 bg-transparent p-0">
            <TabsTrigger value="payments" className="h-10 min-w-40 px-4">
              درگاه‌های پرداخت
            </TabsTrigger>
            <TabsTrigger value="monitoring" className="h-10 min-w-40 px-4">
              مانیتورینگ کاربران
            </TabsTrigger>
            <TabsTrigger value="inventory" className="h-10 min-w-40 px-4">
              محافظت موجودی
            </TabsTrigger>
            <TabsTrigger value="tools" className="h-10 min-w-40 px-4">
              ابزارهای توسعه‌دهنده
            </TabsTrigger>
          </TabsList>
        </div>

        <div className="min-w-0 p-4 sm:p-6">
          <TabsContent value="payments" className="mt-0 space-y-4">
            <div className="space-y-1">
              <h2 className="text-lg font-extrabold">کنترل درگاه‌های پرداخت</h2>
              <p className="text-sm text-muted-foreground">
                نمایش در سبد خرید و امکان استفاده واقعی از هر درگاه را جداگانه کنترل کنید.
              </p>
            </div>
            <PaymentGatewayControlForm controls={paymentGatewayControls} />
          </TabsContent>

          <TabsContent value="monitoring" className="mt-0 space-y-4">
            <div className="space-y-1">
              <h2 className="text-lg font-extrabold">کنترل مانیتورینگ مشتریان</h2>
              <p className="text-sm text-muted-foreground">
                ثبت رفتار بازدیدکننده‌ها و داده‌های داشبورد مانیتورینگ را کنترل کنید.
              </p>
            </div>
            <MonitoringControlForm enabled={customerMonitoringEnabled} />
          </TabsContent>

          <TabsContent value="inventory" className="mt-0 space-y-4">
            <div className="space-y-1">
              <h2 className="text-lg font-extrabold">محافظت از موجودی دیجی‌کالا</h2>
              <p className="text-sm text-muted-foreground">
                تغییرات خارج از سیستم را با موجودی مورد انتظار فروشگاه تطبیق می‌دهد.
              </p>
            </div>
            <MarketplaceStockRestoreForm enabled={marketplaceStockRestoreEnabled} />
          </TabsContent>

          <TabsContent value="tools" className="mt-0">
            <DeveloperToolsLinks pages={pages} />
          </TabsContent>
        </div>
      </Tabs>
    </Card>
  );
}
