'use client';

import { axiosRequest } from '@/utils/axios-request';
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
import { Capability, DashboardResponse, labels } from './wms-capability-center';

export function useWmsCapabilityCenterController() {
  const [dashboard, setDashboard] = useState<DashboardResponse | null>(null);
  const [selectedType, setSelectedType] = useState('receiving');
  const [note, setNote] = useState('');
  const [sku, setSku] = useState('');
  const [barcode, setBarcode] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [fromBinCode, setFromBinCode] = useState('');
  const [toBinCode, setToBinCode] = useState('');
  const [dockCode, setDockCode] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const types = useMemo(
    () => dashboard?.capabilities.map((item) => item.type) ?? Object.keys(labels),
    [dashboard],
  );

  async function loadDashboard() {
    setLoading(true);
    setMessage(null);
    try {
      const response = await axiosRequest('/api/admin/wms/dashboard', { credentials: 'include' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'خطا در دریافت داشبورد WMS');
      setDashboard(data);
    } catch (error) {
      setMessage({
        type: 'error',
        text: error instanceof Error ? error.message : 'خطا در دریافت داشبورد WMS',
      });
    } finally {
      setLoading(false);
    }
  }

  async function createWorkflow() {
    setSaving(true);
    setMessage(null);
    try {
      const response = await axiosRequest('/api/admin/wms/workflows', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: selectedType,
          status: 'open',
          priority: 70,
          dockCode,
          notes: note || `${labels[selectedType] ?? selectedType} task`,
          lines:
            sku || barcode || fromBinCode || toBinCode
              ? [{ sku, barcode, quantity, fromBinCode, toBinCode }]
              : [],
          metadata: { createdFrom: 'wms-capability-center' },
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'خطا در ایجاد عملیات');
      setMessage({ type: 'success', text: `عملیات ${data.workflow.code} ایجاد شد.` });
      setNote('');
      setSku('');
      setBarcode('');
      setQuantity(1);
      setFromBinCode('');
      setToBinCode('');
      setDockCode('');
      await loadDashboard();
    } catch (error) {
      setMessage({
        type: 'error',
        text: error instanceof Error ? error.message : 'خطا در ایجاد عملیات',
      });
    } finally {
      setSaving(false);
    }
  }

  useEffect(() => {
    void loadDashboard();
  }, []);
  return {
    dashboard,
    setDashboard,
    selectedType,
    setSelectedType,
    note,
    setNote,
    sku,
    setSku,
    barcode,
    setBarcode,
    quantity,
    setQuantity,
    fromBinCode,
    setFromBinCode,
    toBinCode,
    setToBinCode,
    dockCode,
    setDockCode,
    loading,
    setLoading,
    saving,
    setSaving,
    message,
    setMessage,
    types,
    loadDashboard,
    createWorkflow,
  };
}
