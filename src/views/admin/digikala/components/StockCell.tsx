'use client';

import { axiosRequest } from '@/utils/axios-request';
import { Button, Chip, CircularProgress, Stack, TextField, Tooltip } from '@mui/material';
import EditRoundedIcon from '@mui/icons-material/EditRounded';
import CheckRoundedIcon from '@mui/icons-material/CheckRounded';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import { useState } from 'react';
import { toast } from 'sonner';

import type { InventoryItem } from './inventory-types';

export default function StockCell({
  item,
  vendorId,
  onUpdated,
}: {
  item: InventoryItem;
  vendorId: string;
  onUpdated: (variantId: number, newStock: number) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(String(item.marketplace_seller_stock));
  const [saving, setSaving] = useState(false);

  function handleSave() {
    const stock = Number(value);
    if (isNaN(stock) || stock < 0) {
      toast.error('موجودی نامعتبر');
      return;
    }
    setSaving(true);
    axiosRequest(
      `/api/digikala/open-api/variants/${item.product_variant_id}/seller-stock?vendorId=${encodeURIComponent(vendorId)}`,
      {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ seller_stock: stock }),
      },
    )
      .then(async (r) => {
        if (!r.ok) {
          const json = (await r.json().catch(() => ({}))) as { error?: string };
          throw new Error(json?.error || `خطای ${r.status}`);
        }
        toast.success('موجودی آپدیت شد');
        onUpdated(item.product_variant_id, stock);
        setEditing(false);
      })
      .catch((err) => toast.error(err instanceof Error ? err.message : 'خطا در آپدیت موجودی'))
      .finally(() => setSaving(false));
  }

  function handleCancel() {
    setValue(String(item.marketplace_seller_stock));
    setEditing(false);
  }

  if (editing) {
    return (
      <Stack direction="row" gap={0.5} alignItems="center">
        <TextField
          size="small"
          type="number"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') handleSave();
            if (e.key === 'Escape') handleCancel();
          }}
          slotProps={{ htmlInput: { min: 0, step: 1, style: { width: 60 } } }}
          autoFocus
          disabled={saving}
        />
        {saving ? (
          <CircularProgress size={18} />
        ) : (
          <>
            <Tooltip title="ذخیره">
              <Button
                size="small"
                sx={{ minWidth: 0, p: 0.5 }}
                color="success"
                onClick={handleSave}
              >
                <CheckRoundedIcon fontSize="small" />
              </Button>
            </Tooltip>
            <Tooltip title="لغو">
              <Button
                size="small"
                sx={{ minWidth: 0, p: 0.5 }}
                color="error"
                onClick={handleCancel}
              >
                <CloseRoundedIcon fontSize="small" />
              </Button>
            </Tooltip>
          </>
        )}
      </Stack>
    );
  }

  const dgkStock = item.marketplace_seller_stock;
  const siteStock = item.match?.quantity;
  const mismatch = siteStock != null && siteStock !== dgkStock;

  return (
    <Stack direction="row" gap={0.5} alignItems="center">
      <Stack direction="row" gap={0.5}>
        {mismatch ? (
          <>
            <Tooltip title="موجودی سایت شما">
              <Chip size="small" label={`سایت: ${siteStock}`} color="warning" />
            </Tooltip>
            <Tooltip title="موجودی دیجی‌کالا">
              <Chip size="small" label={`DGK: ${dgkStock}`} color="secondary" variant="outlined" />
            </Tooltip>
          </>
        ) : (
          <Chip size="small" label={dgkStock} color="success" />
        )}
      </Stack>
      <Tooltip title="ویرایش موجودی">
        <Button
          size="small"
          sx={{ minWidth: 0, p: 0.5 }}
          onClick={() => {
            setValue(String(dgkStock));
            setEditing(true);
          }}
        >
          <EditRoundedIcon fontSize="small" />
        </Button>
      </Tooltip>
    </Stack>
  );
}
