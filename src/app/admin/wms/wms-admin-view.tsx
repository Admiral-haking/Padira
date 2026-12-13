'use client';

import { useEffect, useState, type ReactNode } from 'react';
import dynamic from 'next/dynamic';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { WmsFeedbackProvider } from './wms-context';
import WmsStatCards from './wms-stat-cards';
import WmsReceiveForm from './wms-receive-form';
import WmsInventoryTable from './wms-inventory-table';

// Heavy panels are loaded only when their tab is first opened, keeping the initial
// bundle (and the WebGL scene especially) out of the critical path.
const loading = () => (
  <div className="flex justify-center py-12">
    <Skeleton className="h-10 w-10 rounded-full" />
  </div>
);
const Warehouse3DMap = dynamic(() => import('./warehouse-3d-map'), { ssr: false, loading });
const WmsAiAssistant = dynamic(() => import('./wms-ai-assistant'), { loading });
const WmsLocationDesigner = dynamic(() => import('./wms-location-designer'), { loading });
const WmsVisualFloorDesigner = dynamic(() => import('./wms-visual-floor-designer'), { loading });
const WmsCapabilityCenter = dynamic(() => import('./wms-capability-center'), { loading });
const WmsWorkflowBoard = dynamic(() => import('./wms-workflow-board'), { loading });
const WmsLocationInventory = dynamic(() => import('./wms-location-inventory'), { loading });
const WmsVariantCatalog = dynamic(() => import('./wms-variant-catalog'), { loading });
const WmsMovementHistory = dynamic(() => import('./wms-movement-history'), { loading });
const WmsToolsPanel = dynamic(() => import('./wms-tools-panel'), { loading });

const TABS = [
  'داشبورد و دریافت',
  'نقشه سه‌بعدی',
  'عملیات‌ها',
  'موجودی مکانی',
  'کاتالوگ کالا',
  'حرکات و تاریخچه',
  'ابزار و هشدار',
  'دستیار هوشمند',
  'طراحی چیدمان',
] as const;

export default function WmsAdminView() {
  const [tab, setTab] = useState(0);
  const [refreshSignal, setRefreshSignal] = useState(0);
  // Keep visited tabs mounted to preserve panel state while avoiding unvisited work.
  const [seen, setSeen] = useState<Set<number>>(() => new Set([0]));

  useEffect(() => {
    setSeen((prev) => (prev.has(tab) ? prev : new Set(prev).add(tab)));
  }, [tab]);

  // Refresh dashboard totals every minute while its tab is active.
  useEffect(() => {
    if (tab !== 0) return;
    const id = setInterval(() => setRefreshSignal((value) => value + 1), 60_000);
    return () => clearInterval(id);
  }, [tab]);

  const panel = (index: number, node: ReactNode) => (
    <div
      key={index}
      id={`wms-panel-${index}`}
      role="tabpanel"
      aria-labelledby={`wms-tab-${index}`}
      tabIndex={0}
      hidden={tab !== index}
      className={tab === index ? 'block' : 'hidden'}
    >
      {seen.has(index) ? node : null}
    </div>
  );

  return (
    <WmsFeedbackProvider>
      <div className="space-y-6" dir="rtl">
        <header>
          <h1 className="text-2xl font-black tracking-tight sm:text-3xl">مدیریت انبار WMS</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            دریافت با بارکد، نقشه چیدمان، عملیات انبار و موجودی لحظه‌ای — یکپارچه با موجودی فروشگاه
          </p>
        </header>

        <WmsStatCards refreshSignal={refreshSignal} />

        <div className="overflow-x-auto rounded-lg border bg-card p-1">
          <Tabs value={String(tab)} onValueChange={(value) => setTab(Number(value))}>
            <TabsList aria-label="بخش‌های مدیریت انبار" className="h-auto w-max min-w-full justify-start">
              {TABS.map((label, index) => (
                <TabsTrigger
                  key={label}
                  id={`wms-tab-${index}`}
                  value={String(index)}
                  aria-controls={`wms-panel-${index}`}
                  className="h-9 shrink-0"
                >
                  {label}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        </div>

        {panel(
          0,
          <div className="space-y-6">
            <WmsReceiveForm onReceipt={() => setRefreshSignal((value) => value + 1)} />
            <WmsInventoryTable refreshSignal={refreshSignal} />
          </div>,
        )}
        {panel(1, <Warehouse3DMap />)}
        {panel(
          2,
          <div className="space-y-6">
            <WmsCapabilityCenter />
            <WmsWorkflowBoard />
          </div>,
        )}
        {panel(3, <WmsLocationInventory />)}
        {panel(4, <WmsVariantCatalog />)}
        {panel(5, <WmsMovementHistory />)}
        {panel(6, <WmsToolsPanel />)}
        {panel(7, <WmsAiAssistant />)}
        {panel(
          8,
          <div className="space-y-6">
            <WmsVisualFloorDesigner />
            <WmsLocationDesigner />
          </div>,
        )}
      </div>
    </WmsFeedbackProvider>
  );
}
