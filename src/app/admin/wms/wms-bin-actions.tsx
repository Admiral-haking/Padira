'use client';

import { axiosRequest } from '@/utils/axios-request';
import { useRef, useState } from 'react';
import { Copy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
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
      // Reuse the idempotency key and serialized body for a retry of the same operation.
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
    <div className="space-y-3" dir="rtl">
      <label className="block space-y-1.5 text-sm font-medium">
        <span>عملیات</span>
        <select
          className="flex h-11 w-full rounded-md border bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
          value={op}
          onChange={(event) => setOp(event.target.value as 'adjust' | 'transfer')}
        >
          <option value="adjust">تعدیل موجودی (+/-)</option>
          <option value="transfer">انتقال به مکان دیگر</option>
        </select>
      </label>

      <label className="block space-y-1.5 text-sm font-medium">
        <span>بارکد</span>
        <span className="relative block">
          <Input
            className="pe-11"
            value={barcode}
            onChange={(event) => setBarcode(normalizeBarcodeInput(event.target.value))}
          />
          {barcode && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="absolute inset-y-1 end-1 size-9"
              title="کپی بارکد"
              aria-label="کپی بارکد"
              onClick={() =>
                copyTextToClipboard(barcode)
                  .then(() => notify('بارکد کپی شد.', 'success'))
                  .catch(() => notify('کپی بارکد ممکن نشد.', 'error'))
              }
            >
              <Copy aria-hidden="true" />
            </Button>
          )}
        </span>
      </label>

      <label className="block space-y-1.5 text-sm font-medium">
        <span>{op === 'adjust' ? 'تغییر (مثبت/منفی)' : 'تعداد انتقال'}</span>
        <Input
          type="number"
          step={0.001}
          min={op === 'transfer' ? 0.001 : undefined}
          value={quantity}
          onChange={(event) => setQuantity(Number(event.target.value))}
        />
      </label>

      {op === 'transfer' && (
        <label className="block space-y-1.5 text-sm font-medium">
          <span>به مکان (binCode)</span>
          <Input value={toBinCode} onChange={(event) => setToBinCode(event.target.value)} />
        </label>
      )}

      <Button size="sm" onClick={submit} disabled={busy}>
        {busy ? 'در حال ثبت…' : 'ثبت'}
      </Button>
    </div>
  );
}
