'use client';
import { useWmsCapabilityCenterController } from './wms-capability-center.wms-capability-center-controller';
import { renderWmsCapabilityCenter } from './wms-capability-center.wms-capability-center-view';

import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  Grid,
  LinearProgress,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { AddTaskRounded, HubRounded, RefreshRounded } from '@mui/icons-material';
import WmsBarChart from './wms-bar-chart';

export type Capability = {
  type: string;
  enabled: boolean;
  open: number;
  completed: number;
};

export type DashboardResponse = {
  capabilities: Capability[];
  generatedAt: string;
};

export const labels: Record<string, string> = {
  receiving: 'دریافت کالا',
  'quality-control': 'کنترل کیفیت',
  'put-away': 'جانمایی',
  'cross-dock': 'Cross-docking',
  transfer: 'جابجایی داخلی',
  allocation: 'تخصیص سفارش',
  wave: 'Wave Planning',
  picking: 'چیدمان',
  packing: 'بسته‌بندی',
  shipping: 'حمل',
  'cycle-count': 'موجودی‌شمارش',
  'blocked-stock': 'موجودی مسدود/معیوب',
  'master-data': 'Master Data',
  'serial-lot-tracking': 'Serial/Lot Tracking',
  labor: 'مدیریت نیروی کار',
  slotting: 'Slotting Optimization',
  automation: 'Automation/Robotics',
  'yard-dock': 'Yard & Dock',
  'value-added-service': 'VAS/Kitting',
  replenishment: 'تامین مجدد',
  'predictive-analytics': 'تحلیل پیش‌بینی',
  'multi-warehouse': 'چند انبار/چند مالک',
  iot: 'IoT سنسورها',
  reporting: 'گزارش‌گیری',
  'voice-picking': 'Voice Picking',
};

export default function WmsCapabilityCenter() {
  const model = useWmsCapabilityCenterController();
  return renderWmsCapabilityCenter(model);
}
