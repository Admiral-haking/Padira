'use client';

import { axiosRequest } from '@/utils/axios-request';
import { useRef, useState, type FormEvent } from 'react';
import { ScanLine, Save } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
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
    <Card className="p-0">
      <form onSubmit={submitForm} className="space-y-5 p-4" dir="rtl">
        <div className="flex items-center gap-2">
          <ScanLine aria-hidden="true" className="size-5 text-primary" />
          <h2 className="text-lg font-extrabold">ثبت ورود کالا</h2>
        </div>

        <div className="grid grid-cols-2 gap-3 md:grid-cols-12">
          <label className="col-span-2 space-y-1.5 text-sm font-medium md:col-span-4">
            <span>بارکد یا QR</span>
            <Input
              ref={barcodeInputRef}
              dir="ltr"
              className="font-mono"
              value={barcode}
              onChange={(event) => setBarcode(normalizeBarcodeInput(event.target.value))}
              required
              autoFocus
            />
          </label>
          <label className="space-y-1.5 text-sm font-medium md:col-span-2">
            <span>تعداد</span>
            <Input
              type="number"
              min={0.001}
              step={0.001}
              value={quantity}
              onChange={(event) => setQuantity(Number(event.target.value))}
              required
            />
          </label>
          <label className="space-y-1.5 text-sm font-medium md:col-span-2">
            <span>انبار</span>
            <Input value={warehouseCode} onChange={(event) => setWarehouseCode(event.target.value)} />
          </label>
          <label className="col-span-2 space-y-1.5 text-sm font-medium md:col-span-2">
            <span>قفسه/بین</span>
            <Input
              value={binCode}
              onChange={(event) => setBinCode(event.target.value)}
              required
            />
          </label>
          <div className="col-span-2 flex items-end md:col-span-2">
            <Button type="submit" size="lg" className="h-11 w-full" disabled={saving}>
              <Save aria-hidden="true" />
              {saving ? 'در حال ثبت…' : 'ثبت ورود'}
            </Button>
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <span id="wms-auto-submit-label" className="text-sm">
              ثبت خودکار با هر اسکن (حالت پشت‌سرهم)
            </span>
            <Switch
              aria-labelledby="wms-auto-submit-label"
              checked={autoSubmit}
              onChange={(event) => setAutoSubmit(event.target.checked)}
              className="has-[:checked]:bg-primary"
            />
          </div>
          <BarcodeScanner onDetected={handleDetected} />
        </div>

        {error && (
          <Alert role="alert" className="border-destructive/40 bg-destructive/5 text-destructive">
            {error}
          </Alert>
        )}
      </form>
    </Card>
  );
}
