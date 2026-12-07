'use client';

import { axiosRequest } from '@/utils/axios-request';
import { useEffect, useState, type FormEvent } from 'react';
import ExpandMoreRounded from '@mui/icons-material/ExpandMoreRounded';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  MenuItem,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import { EditableLocation, locationTypes, sizes, emptyForm } from './wms-simple-location-dialog';

export function useWmsSimpleLocationDialogController({
  open,
  location,
  defaultWarehouseCode,
  onClose,
  onSaved,
}: {
  open: boolean;
  location: EditableLocation | null;
  defaultWarehouseCode: string;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [form, setForm] = useState(emptyForm);
  const [size, setSize] = useState<keyof typeof sizes>('medium');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (!location) {
      setForm({ ...emptyForm, warehouseCode: defaultWarehouseCode });
      setSize('medium');
      return;
    }
    setForm({
      warehouseCode: location.warehouseCode,
      zoneCode: location.zoneCode,
      aisleCode: location.aisleCode,
      rackCode: location.rackCode,
      bayCode: location.bayCode,
      tierCode: location.tierCode,
      binCode: location.binCode,
      type: location.type,
      x: location.position.x,
      y: location.position.y,
      z: location.position.z,
      width: location.dimensions.width,
      height: location.dimensions.height,
      depth: location.dimensions.depth,
      maxUnits: location.capacity?.maxUnits ?? 80,
      maxWeightKg: location.capacity?.maxWeightKg ?? 0,
      rotationY: location.rotationY ?? 0,
    });
  }, [defaultWarehouseCode, location, open]);

  function change(key: keyof typeof form, value: string | number) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function chooseSize(next: keyof typeof sizes) {
    setSize(next);
    const preset = sizes[next];
    setForm((current) => ({
      ...current,
      width: preset.width,
      height: preset.height,
      depth: preset.depth,
    }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    const automaticCode = [
      form.warehouseCode,
      form.zoneCode,
      form.aisleCode,
      form.rackCode,
      form.tierCode,
    ]
      .join('-')
      .replace(/\s+/g, '-');
    const body = {
      warehouseCode: form.warehouseCode,
      zoneCode: form.zoneCode,
      aisleCode: form.aisleCode,
      rackCode: form.rackCode,
      bayCode: form.bayCode,
      tierCode: form.tierCode,
      binCode: form.binCode.trim() || automaticCode,
      type: form.type,
      rotationY: form.rotationY,
      position: { x: form.x, y: form.y, z: form.z },
      dimensions: { width: form.width, height: form.height, depth: form.depth },
      capacity: { maxUnits: form.maxUnits, maxWeightKg: form.maxWeightKg || undefined },
      active: true,
    };
    try {
      const response = await axiosRequest(
        location ? `/api/admin/wms/locations/${location._id}` : '/api/admin/wms/locations',
        {
          method: location ? 'PATCH' : 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(location ? body : { mode: 'single', location: body }),
        },
      );
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'ذخیره انجام نشد.');
      await onSaved();
      onClose();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'ذخیره انجام نشد.');
    } finally {
      setSaving(false);
    }
  }
  return {
    open,
    location,
    defaultWarehouseCode,
    onClose,
    onSaved,
    form,
    setForm,
    size,
    setSize,
    saving,
    setSaving,
    error,
    setError,
    change,
    chooseSize,
    submit,
  };
}
