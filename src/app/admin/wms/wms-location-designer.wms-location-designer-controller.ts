'use client';

import { axiosRequest } from '@/utils/axios-request';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Alert,
  Button,
  Chip,
  Grid,
  LinearProgress,
  MenuItem,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import {
  AddLocationAltRounded,
  DeleteRounded,
  EditLocationAltRounded,
  RefreshRounded,
  TuneRounded,
  ViewInArRounded,
} from '@mui/icons-material';
import WmsSimpleLocationDialog, { type EditableLocation } from './wms-simple-location-dialog';
import {
  LocationRow,
  LocationResponse,
  numberFormatter,
  locationTypes,
} from './wms-location-designer';

export function useWmsLocationDesignerController() {
  const [warehouseCode, setWarehouseCode] = useState('MAIN');
  const [zoneCode, setZoneCode] = useState('FAST');
  const [aisleCode, setAisleCode] = useState('A');
  const [rackPrefix, setRackPrefix] = useState('R');
  const [type, setType] = useState('rack');
  const [racks, setRacks] = useState(4);
  const [bays, setBays] = useState(1);
  const [tiers, setTiers] = useState(3);
  const [startX, setStartX] = useState(-14);
  const [startZ, setStartZ] = useState(0);
  const [rackSpacing, setRackSpacing] = useState(5.6);
  const [tierSpacing, setTierSpacing] = useState(1.6);
  const [width, setWidth] = useState(4.4);
  const [height, setHeight] = useState(1.2);
  const [depth, setDepth] = useState(2);
  const [capacity, setCapacity] = useState(80);
  const [q, setQ] = useState('');
  const [data, setData] = useState<LocationResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [advanced, setAdvanced] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [editingLocation, setEditingLocation] = useState<LocationRow | null>(null);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const url = useMemo(() => {
    const params = new URLSearchParams({ warehouseCode, limit: '80', active: 'true' });
    if (q.trim()) params.set('q', q.trim());
    return `/api/admin/wms/locations?${params.toString()}`;
  }, [q, warehouseCode]);

  async function load() {
    setLoading(true);
    try {
      const response = await axiosRequest(url, { credentials: 'include' });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'خطا در دریافت ساختار انبار');
      setData(payload);
    } catch (error) {
      setMessage({
        type: 'error',
        text: error instanceof Error ? error.message : 'خطا در دریافت ساختار انبار',
      });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    window.addEventListener('wms-locations-refresh', load);
    return () => window.removeEventListener('wms-locations-refresh', load);
  }, [url]);

  function refreshMap() {
    window.dispatchEvent(new Event('wms-map-refresh'));
  }

  async function afterManualSave() {
    await load();
    refreshMap();
    setMessage({ type: 'success', text: 'مکان آزاد ذخیره شد و نقشه سه‌بعدی بروزرسانی شد.' });
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      const response = await axiosRequest('/api/admin/wms/locations', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'generate',
          config: {
            warehouseCode,
            zoneCode,
            aisleCode,
            rackPrefix,
            type,
            racks,
            bays,
            tiers,
            startX,
            startZ,
            rackSpacing,
            tierSpacing,
            dimensions: { width, height, depth },
            capacity: { maxUnits: capacity },
            replaceAisle: false,
          },
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'ثبت ساختار انجام نشد');
      setMessage({ type: 'success', text: 'ساختار انبار ثبت شد و نقشه سه‌بعدی بروزرسانی می‌شود.' });
      await load();
      refreshMap();
    } catch (error) {
      setMessage({
        type: 'error',
        text: error instanceof Error ? error.message : 'ثبت ساختار انجام نشد',
      });
    } finally {
      setSaving(false);
    }
  }

  async function remove(id: string) {
    if (
      !window.confirm(
        'این مکان از نقشه فعال حذف شود؟ اگر موجودی داشته باشد سیستم اجازه حذف نمی‌دهد.',
      )
    )
      return;
    setMessage(null);
    try {
      const response = await axiosRequest(`/api/admin/wms/locations/${id}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'حذف مکان انجام نشد');
      setMessage({ type: 'success', text: 'مکان حذف شد.' });
      await load();
      refreshMap();
    } catch (error) {
      setMessage({
        type: 'error',
        text: error instanceof Error ? error.message : 'حذف مکان انجام نشد',
      });
    }
  }

  return {
    warehouseCode,
    setWarehouseCode,
    zoneCode,
    setZoneCode,
    aisleCode,
    setAisleCode,
    rackPrefix,
    setRackPrefix,
    type,
    setType,
    racks,
    setRacks,
    bays,
    setBays,
    tiers,
    setTiers,
    startX,
    setStartX,
    startZ,
    setStartZ,
    rackSpacing,
    setRackSpacing,
    tierSpacing,
    setTierSpacing,
    width,
    setWidth,
    height,
    setHeight,
    depth,
    setDepth,
    capacity,
    setCapacity,
    q,
    setQ,
    data,
    setData,
    loading,
    setLoading,
    saving,
    setSaving,
    advanced,
    setAdvanced,
    manualOpen,
    setManualOpen,
    editingLocation,
    setEditingLocation,
    message,
    setMessage,
    url,
    load,
    refreshMap,
    afterManualSave,
    submit,
    remove,
  };
}
