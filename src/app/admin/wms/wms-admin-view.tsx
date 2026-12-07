'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { Box, CircularProgress, Stack, Tab, Tabs, Typography } from '@mui/material';
import { WmsFeedbackProvider } from './wms-context';
import WmsStatCards from './wms-stat-cards';
import WmsReceiveForm from './wms-receive-form';
import WmsInventoryTable from './wms-inventory-table';

// Heavy panels are loaded only when their tab is first opened, keeping the initial
// bundle (and the WebGL scene especially) out of the critical path.
const loading = () => (
  <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
    <CircularProgress />
  </Box>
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
  // Track which tabs have been opened so we keep them mounted (preserving state)
  // but never mount a tab the operator hasn't visited.
  const [seen, setSeen] = useState<Set<number>>(() => new Set([0]));

  useEffect(() => {
    setSeen((prev) => (prev.has(tab) ? prev : new Set(prev).add(tab)));
  }, [tab]);

  // Light auto-refresh for the dashboard tab (every 60s) so multiple operators see
  // fresh numbers without manual reloads.
  useEffect(() => {
    if (tab !== 0) return;
    const id = setInterval(() => setRefreshSignal((value) => value + 1), 60_000);
    return () => clearInterval(id);
  }, [tab]);

  const panel = (index: number, node: React.ReactNode) => (
    <Box key={index} hidden={tab !== index} sx={{ display: tab === index ? 'block' : 'none' }}>
      {seen.has(index) ? node : null}
    </Box>
  );

  return (
    <WmsFeedbackProvider>
      <Stack spacing={3} dir="rtl">
        <Box>
          <Typography variant="h4" fontWeight={900}>
            مدیریت انبار WMS
          </Typography>
          <Typography color="text.secondary" mt={1}>
            دریافت با بارکد، نقشه چیدمان، عملیات انبار و موجودی لحظه‌ای — یکپارچه با موجودی فروشگاه
          </Typography>
        </Box>

        <WmsStatCards refreshSignal={refreshSignal} />

        <Tabs
          value={tab}
          onChange={(_, value) => setTab(value)}
          variant="scrollable"
          scrollButtons="auto"
        >
          {TABS.map((label) => (
            <Tab key={label} label={label} />
          ))}
        </Tabs>

        {panel(
          0,
          <Stack spacing={3}>
            <WmsReceiveForm onReceipt={() => setRefreshSignal((value) => value + 1)} />
            <WmsInventoryTable refreshSignal={refreshSignal} />
          </Stack>,
        )}
        {panel(1, <Warehouse3DMap />)}
        {panel(
          2,
          <Stack spacing={3}>
            <WmsCapabilityCenter />
            <WmsWorkflowBoard />
          </Stack>,
        )}
        {panel(3, <WmsLocationInventory />)}
        {panel(4, <WmsVariantCatalog />)}
        {panel(5, <WmsMovementHistory />)}
        {panel(6, <WmsToolsPanel />)}
        {panel(7, <WmsAiAssistant />)}
        {panel(
          8,
          <Stack spacing={3}>
            <WmsVisualFloorDesigner />
            <WmsLocationDesigner />
          </Stack>,
        )}
      </Stack>
    </WmsFeedbackProvider>
  );
}
