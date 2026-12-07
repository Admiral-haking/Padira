'use client';

import { axiosRequest } from '@/utils/axios-request';
import { useRef, useState } from 'react';
import {
  Button,
  IconButton,
  InputAdornment,
  MenuItem,
  Stack,
  TextField,
  Tooltip,
} from '@mui/material';
import { ContentCopyRounded } from '@mui/icons-material';
import { hasSupportedInventoryPrecision } from '@/lib/inventory-state';
import { useWmsFeedback } from './wms-context';
import { prepareWmsIdempotentRequest, type PendingWmsAttempt } from './wms-idempotency';
import { normalizeBarcodeInput } from '@/utils/barcode-input';
import { copyTextToClipboard } from '@/utils/clipboard';

type Props = {
  binCode: string;
  defaultBarcode?: string;
  onDone?: () => void;
};

/** Inline adjust / transfer actions for the bin selected on the 3D map. */
export default function WmsBinActions({ binCode, defaultBarcode, onDone }: Props) {
  const { notify } = useWmsFeedback();
  const [op, setOp] = useState<'adjust' | 'transfer'>('adjust');
  const [barcode, setBarcode] = useState(defaultBarcode ?? '');
  const [quantity, setQuantity] = useState(1);
  const [toBinCode, setToBinCode] = useState('');
  const [busy, setBusy] = useState(false);
  const pendingAttemptRef = useRef<PendingWmsAttempt | null>(null);

  async function submit() {
    const normalizedBarcode = normalizeBarcodeInput(barcode);
    if (!normalizedBarcode) {
      notify('بارکد را وارد کنید.', 'warning');
      return;
    }
    if (
      !Number.isFinite(quantity) ||
      !hasSupportedInventoryPrecision(quantity) ||
      quantity === 0 ||
      (op === 'transfer' && quantity < 0)
    ) {
      notify(
        op === 'transfer'
          ? 'مقدار انتقال باید مثبت و حداکثر دارای سه رقم اعشار باشد.'
          : 'تغییر موجودی باید غیرصفر و حداکثر دارای سه رقم اعشار باشد.',
        'warning',
      );
      return;
    }
    if (op === 'transfer' && !toBinCode.trim()) {
      notify('مکان مقصد را وارد کنید.', 'warning');
      return;
    }
    setBusy(true);
    try {
      const payload =
        op === 'adjust'
          ? {
              op: 'adjust',
              barcode: normalizedBarcode,
              quantityDelta: quantity,
              binCode,
            }
          : {
              op: 'transfer',
              barcode: normalizedBarcode,
              quantity,
              fromBinCode: binCode,
              toBinCode: toBinCode.trim(),
            };
      const request = prepareWmsIdempotentRequest(payload, pendingAttemptRef.current);
      // Set synchronously before the network call. A timeout/manual retry of the
      // same payload reuses both this key and the byte-identical serialized body.
      pendingAttemptRef.current = request.attempt;
      const res = await axiosRequest('/api/admin/wms/movements', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: request.serializedBody,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'عملیات ناموفق بود.');
      pendingAttemptRef.current = null;
      notify(op === 'adjust' ? 'تعدیل موجودی ثبت شد.' : 'انتقال موجودی ثبت شد.', 'success');
      window.dispatchEvent(new Event('wms-map-refresh'));
      onDone?.();
    } catch (error) {
      notify(error instanceof Error ? error.message : 'عملیات ناموفق بود.', 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Stack spacing={1.25}>
      <TextField
        select
        size="small"
        label="عملیات"
        value={op}
        onChange={(e) => setOp(e.target.value as 'adjust' | 'transfer')}
      >
        <MenuItem value="adjust">تعدیل موجودی (+/-)</MenuItem>
        <MenuItem value="transfer">انتقال به مکان دیگر</MenuItem>
      </TextField>
      <TextField
        size="small"
        label="بارکد"
        value={barcode}
        onChange={(e) => setBarcode(normalizeBarcodeInput(e.target.value))}
        slotProps={{
          input: {
            endAdornment: barcode ? (
              <InputAdornment position="end">
                <Tooltip title="کپی بارکد">
                  <IconButton
                    size="small"
                    onClick={() =>
                      copyTextToClipboard(barcode)
                        .then(() => notify('بارکد کپی شد.', 'success'))
                        .catch(() => notify('کپی بارکد ممکن نشد.', 'error'))
                    }
                  >
                    <ContentCopyRounded fontSize="small" />
                  </IconButton>
                </Tooltip>
              </InputAdornment>
            ) : undefined,
          },
        }}
      />
      <TextField
        size="small"
        type="number"
        label={op === 'adjust' ? 'تغییر (مثبت/منفی)' : 'تعداد انتقال'}
        value={quantity}
        onChange={(e) => setQuantity(Number(e.target.value))}
        inputProps={{ step: 0.001, ...(op === 'transfer' ? { min: 0.001 } : {}) }}
      />
      {op === 'transfer' && (
        <TextField
          size="small"
          label="به مکان (binCode)"
          value={toBinCode}
          onChange={(e) => setToBinCode(e.target.value)}
        />
      )}
      <Button variant="contained" size="small" onClick={submit} disabled={busy}>
        ثبت
      </Button>
    </Stack>
  );
}
