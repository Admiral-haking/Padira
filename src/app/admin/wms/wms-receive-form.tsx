'use client';

import { axiosRequest } from '@/utils/axios-request';
import { useRef, useState, type FormEvent } from 'react';
import {
  Alert,
  Box,
  Button,
  FormControlLabel,
  Grid,
  Paper,
  Stack,
  Switch,
  TextField,
  Typography,
} from '@mui/material';
import { QrCodeScannerRounded, SaveRounded } from '@mui/icons-material';
import { hasSupportedInventoryPrecision } from '@/lib/inventory-state';
import BarcodeScanner from './barcode-scanner';
import { useWmsFeedback } from './wms-context';
import { prepareWmsIdempotentRequest, type PendingWmsAttempt } from './wms-idempotency';
import { normalizeBarcodeInput } from '@/utils/barcode-input';

const numberFormatter = new Intl.NumberFormat('fa-IR');

export default function WmsReceiveForm({ onReceipt }: { onReceipt?: () => void }) {
  const { notify } = useWmsFeedback();
  const barcodeInputRef = useRef<HTMLInputElement | null>(null);
  const [barcode, setBarcode] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [warehouseCode, setWarehouseCode] = useState('MAIN');
  const [binCode, setBinCode] = useState('');
  const [autoSubmit, setAutoSubmit] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pendingAttemptRef = useRef<PendingWmsAttempt | null>(null);

  async function send(code: string, qty: number) {
    if (!Number.isFinite(qty) || qty <= 0 || !hasSupportedInventoryPrecision(qty)) {
      const message = 'تعداد باید مثبت و حداکثر دارای سه رقم اعشار باشد.';
      setError(message);
      notify(message, 'warning');
      return;
    }
    if (!binCode.trim()) {
      const message = 'کد قفسه/بین الزامی است.';
      setError(message);
      notify(message, 'warning');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const request = prepareWmsIdempotentRequest(
        {
          barcode: normalizeBarcodeInput(code),
          quantity: qty,
          warehouseCode,
          binCode: binCode.trim(),
          source: 'admin-panel',
        },
        pendingAttemptRef.current,
      );
      pendingAttemptRef.current = request.attempt;
      const response = await axiosRequest('/api/admin/wms/receipts', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: request.serializedBody,
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'ثبت ورود کالا ناموفق بود.');
      pendingAttemptRef.current = null;
      notify(
        `${data.receipt.title ?? code} ثبت شد. موجودی جدید: ${numberFormatter.format(data.receipt.quantityAfter)}`,
        'success',
      );
      setBarcode('');
      setQuantity(1);
      barcodeInputRef.current?.focus();
      onReceipt?.();
    } catch (submitError) {
      const message =
        submitError instanceof Error ? submitError.message : 'ثبت ورود کالا ناموفق بود.';
      setError(message);
      notify(message, 'error');
    } finally {
      setSaving(false);
    }
  }

  function submitForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = normalizeBarcodeInput(barcode);
    if (code) void send(code, quantity);
  }

  function handleDetected(code: string) {
    const normalized = normalizeBarcodeInput(code);
    setBarcode(normalized);
    // In continuous-scan mode, every detected barcode is received immediately (qty 1).
    if (autoSubmit && !saving && normalized) void send(normalized, 1);
  }

  return (
    <Paper component="form" onSubmit={submitForm} sx={{ p: 2 }}>
      <Stack spacing={2}>
        <Stack direction="row" alignItems="center" spacing={1}>
          <QrCodeScannerRounded color="primary" />
          <Typography variant="h6" fontWeight={800}>
            ثبت ورود کالا
          </Typography>
        </Stack>
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, md: 4 }}>
            <TextField
              inputRef={barcodeInputRef}
              label="بارکد یا QR"
              value={barcode}
              onChange={(event) => setBarcode(normalizeBarcodeInput(event.target.value))}
              fullWidth
              required
              autoFocus
              inputProps={{ dir: 'ltr', style: { fontFamily: 'monospace' } }}
            />
          </Grid>
          <Grid size={{ xs: 6, md: 2 }}>
            <TextField
              label="تعداد"
              type="number"
              value={quantity}
              onChange={(event) => setQuantity(Number(event.target.value))}
              fullWidth
              required
              inputProps={{ min: 0.001, step: 0.001 }}
            />
          </Grid>
          <Grid size={{ xs: 6, md: 2 }}>
            <TextField
              label="انبار"
              value={warehouseCode}
              onChange={(event) => setWarehouseCode(event.target.value)}
              fullWidth
            />
          </Grid>
          <Grid size={{ xs: 12, md: 2 }}>
            <TextField
              label="قفسه/بین"
              value={binCode}
              onChange={(event) => setBinCode(event.target.value)}
              fullWidth
              required
            />
          </Grid>
          <Grid size={{ xs: 12, md: 2 }}>
            <Button
              type="submit"
              variant="contained"
              size="large"
              fullWidth
              disabled={saving}
              startIcon={<SaveRounded />}
              sx={{ minHeight: 56 }}
            >
              ثبت ورود
            </Button>
          </Grid>
        </Grid>
        <Box>
          <FormControlLabel
            control={
              <Switch
                checked={autoSubmit}
                onChange={(event) => setAutoSubmit(event.target.checked)}
              />
            }
            label="ثبت خودکار با هر اسکن (حالت پشت‌سرهم)"
          />
          <BarcodeScanner onDetected={handleDetected} />
        </Box>
        {error && <Alert severity="error">{error}</Alert>}
      </Stack>
    </Paper>
  );
}
