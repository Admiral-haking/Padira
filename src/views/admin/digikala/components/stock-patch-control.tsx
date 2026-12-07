'use client';

import { Button, Stack, TextField } from '@mui/material';
import axios from 'axios';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';

type DgkStockPatchControlProps = {
  vendorId: string;
  dgkVariantId: number;
  initialStock: number;
  disabled?: boolean;
  onUpdated?: (stock: number) => void;
};

export default function DgkStockPatchControl({
  vendorId,
  dgkVariantId,
  initialStock,
  disabled,
  onUpdated,
}: DgkStockPatchControlProps) {
  const norm = Math.max(0, Math.floor(Number(initialStock) || 0));
  // Keep a string buffer so the field can be cleared and retyped, and sync the
  // buffer from the prop so a refresh or bulk action updates what the user sees.
  const [stock, setStock] = useState(String(norm));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setStock(String(Math.max(0, Math.floor(Number(initialStock) || 0))));
  }, [initialStock, dgkVariantId]);

  async function handleSave() {
    const value = parseInt(stock, 10);
    if (!Number.isFinite(value) || value < 0) {
      toast.error('موجودی معتبر نیست.');
      return;
    }

    setSaving(true);
    try {
      await axios.patch('/api/digikala/inventory', {
        vendorId,
        dgkVariantId,
        stock: value,
      });
      toast.success('موجودی واریانت در دیجی‌کالا به‌روزرسانی شد.');
      onUpdated?.(value);
    } catch (error) {
      const message =
        (axios.isAxiosError(error) && typeof error.response?.data?.error === 'string'
          ? error.response.data.error
          : null) ?? 'به‌روزرسانی موجودی دیجی‌کالا انجام نشد.';
      toast.error(message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Stack direction="row" gap={0.75} alignItems="center" sx={{ minWidth: 190 }}>
      <TextField
        type="number"
        size="small"
        label="موجودی"
        value={stock}
        onChange={(event) => setStock(event.target.value)}
        disabled={disabled || saving}
        inputProps={{ min: 0 }}
        sx={{ width: 92 }}
      />
      <Button
        size="small"
        variant="outlined"
        onClick={handleSave}
        disabled={disabled || saving || !vendorId || !dgkVariantId || parseInt(stock, 10) === norm}
      >
        اعمال
      </Button>
    </Stack>
  );
}
