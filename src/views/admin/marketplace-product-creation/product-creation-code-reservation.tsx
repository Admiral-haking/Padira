'use client';

import { useEffect, useMemo, useState } from 'react';
import { Alert, Button, MenuItem, Stack, TextField, Typography } from '@mui/material';
import ConfirmationNumberOutlinedIcon from '@mui/icons-material/ConfirmationNumberOutlined';
import { axiosRequest } from '@/utils/axios-request';
import type { MarketplaceVariantDraft } from './product-creation-contract';

type BarcodePrefix = { prefix?: string; name?: string; last?: number };

export function ProductCreationCodeReservation({
  sourceProductId,
  rows,
  onRowsChange,
  disabled = false,
}: {
  sourceProductId: string;
  rows: MarketplaceVariantDraft[];
  onRowsChange: (rows: MarketplaceVariantDraft[]) => void;
  disabled?: boolean;
}) {
  const [prefixes, setPrefixes] = useState<BarcodePrefix[]>([]);
  const [prefix, setPrefix] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const missingRows = useMemo(
    () => rows.filter((row) => row.localVariantId && !String(row.supplierCode || '').trim()),
    [rows],
  );

  useEffect(() => {
    let active = true;
    void axiosRequest('/api/barcode', { credentials: 'include' })
      .then(async (response) => {
        const data = await response.json().catch(() => []);
        if (!response.ok) throw new Error(data?.error || 'فهرست پیشوندها دریافت نشد');
        if (active) {
          const values = Array.isArray(data) ? data : [];
          setPrefixes(values);
          if (values[0]?.prefix) setPrefix((current) => current || String(values[0].prefix));
        }
      })
      .catch((reason) => {
        if (active)
          setError(reason instanceof Error ? reason.message : 'فهرست پیشوندها دریافت نشد');
      });
    return () => {
      active = false;
    };
  }, []);

  async function reserveCodes() {
    if (!sourceProductId || !prefix || !missingRows.length || loading) return;
    setLoading(true);
    setError('');
    setMessage('');
    try {
      const response = await axiosRequest('/api/marketplace/product-creation-context', {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          action: 'reserve_codes',
          sourceProductId,
          prefix,
          variantIds: missingRows.map((row) => row.localVariantId),
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok && response.status !== 207)
        throw new Error(data?.error || 'رزرو کد فروشنده ناموفق بود');
      const assigned = new Map<string, string>(
        (Array.isArray(data?.assigned) ? data.assigned : []).map((item: any) => [
          String(item.variantId),
          String(item.code),
        ]),
      );
      if (assigned.size) {
        onRowsChange(
          rows.map((row) =>
            row.localVariantId && assigned.has(row.localVariantId)
              ? { ...row, supplierCode: assigned.get(row.localVariantId) || row.supplierCode }
              : row,
          ),
        );
      }
      setMessage(
        `${assigned.size.toLocaleString('fa-IR')} کد به‌صورت اتمیک روی واریانت‌های بدون کد ثبت شد${
          data?.skippedVariantIds?.length ? '؛ چند واریانت به‌دلیل تغییر هم‌زمان رد شد.' : '.'
        }`,
      );
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'رزرو کد فروشنده ناموفق بود');
    } finally {
      setLoading(false);
    }
  }

  if (!sourceProductId) return null;

  return (
    <Stack spacing={1}>
      <Typography variant="subtitle2" fontWeight={800}>
        رزرو کد فروشنده برای واریانت‌های بدون کد
      </Typography>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems={{ sm: 'center' }}>
        <TextField
          select
          size="small"
          label="پیشوند کد"
          value={prefix}
          onChange={(event) => setPrefix(event.target.value)}
          disabled={disabled || loading || !prefixes.length}
          sx={{ minWidth: 220 }}
        >
          {prefixes.map((item) => (
            <MenuItem key={String(item.prefix)} value={String(item.prefix)}>
              {item.prefix} · {item.name || 'بدون نام'}
            </MenuItem>
          ))}
        </TextField>
        <Button
          variant="outlined"
          startIcon={<ConfirmationNumberOutlinedIcon />}
          onClick={() => void reserveCodes()}
          disabled={disabled || loading || !prefix || !missingRows.length}
          sx={{ minHeight: 44 }}
        >
          {loading ? 'در حال رزرو…' : `رزرو ${missingRows.length.toLocaleString('fa-IR')} کد`}
        </Button>
      </Stack>
      <Typography variant="caption" color="text.secondary">
        کدهای موجود تغییر نمی‌کنند؛ کدهای جدید با شمارندهٔ اتمیک فعلی رزرو و فقط در فیلد barcode
        واریانت محلی ثبت می‌شوند.
      </Typography>
      {error ? <Alert severity="error">{error}</Alert> : null}
      {message ? <Alert severity="success">{message}</Alert> : null}
      {!missingRows.length ? (
        <Alert severity="info">همهٔ واریانت‌های متصل کد فروشنده دارند.</Alert>
      ) : null}
    </Stack>
  );
}
