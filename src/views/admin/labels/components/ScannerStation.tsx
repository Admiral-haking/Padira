'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Copy, History, QrCode, Search } from 'lucide-react';
import { toast } from 'sonner';

import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import BarcodeScanner from '@/app/admin/wms/barcode-scanner';
import { useScannerInput } from '../use-scanner-input';
import ScannerResultCard from './ScannerResultCard';
import type { LabelLookupResponse, LabelVariantRow } from '../labels-types';
import { normalizeBarcodeInput } from '@/utils/barcode-input';
import { copyTextToClipboard } from '@/utils/clipboard';

type Props = {
  lookupCode: (code: string) => Promise<LabelLookupResponse>;
  addToQueue: (item: LabelVariantRow) => void;
};

type HistoryEntry = { code: string; title: string; at: number; found: boolean };

/** Short confirmation tone so the operator can keep their eyes on the goods. */
function beep(ok: boolean) {
  try {
    const Ctx =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = ok ? 880 : 220;
    gain.gain.value = 0.06;
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + (ok ? 0.09 : 0.22));
    window.setTimeout(() => void ctx.close(), 500);
  } catch {
    /* audio is a nicety, never a blocker */
  }
}

export default function ScannerStation({ lookupCode, addToQueue }: Props) {
  const [armed, setArmed] = useState(true);
  const [autoAdd, setAutoAdd] = useState(false);
  const [manual, setManual] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ item: LabelVariantRow | null; code: string } | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const autoAddRef = useRef(autoAdd);
  autoAddRef.current = autoAdd;

  const handleScan = useCallback(
    async (raw: string) => {
      const code = normalizeBarcodeInput(raw);
      if (!code) return;
      setBusy(true);
      try {
        const response = await lookupCode(code);
        setResult({ item: response.item, code });
        beep(Boolean(response.item));
        setHistory((current) =>
          [
            {
              code,
              title: response.item?.title ?? 'یافت نشد',
              at: Date.now(),
              found: Boolean(response.item),
            },
            ...current,
          ].slice(0, 20),
        );
        if (response.item && autoAddRef.current) {
          addToQueue(response.item);
          toast.success(`«${response.item.title}» به صف چاپ اضافه شد.`);
        }
      } catch (error) {
        beep(false);
        toast.error(error instanceof Error ? error.message : 'جست‌وجوی کد ناموفق بود.');
      } finally {
        setBusy(false);
        setManual('');
      }
    },
    [addToQueue, lookupCode],
  );

  useScannerInput({ enabled: armed, onScan: handleScan });

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  return (
    <div className="space-y-4">
      <section className="rounded-xl border bg-card p-4">
        <div className="space-y-4">
          <div className="flex items-start gap-3">
            <QrCode className={`mt-0.5 size-5 shrink-0 ${armed ? 'text-emerald-600' : 'text-muted-foreground'}`} />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-semibold">لیبل‌خوان</h2>
                <Badge variant={armed ? 'secondary' : 'outline'}>
                  {armed ? 'آمادهٔ اسکن' : 'غیرفعال'}
                </Badge>
              </div>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">
                اسکنر سیمی یا بی‌سیم (HID) را وصل کنید و بارکد بزنید — نیازی به کلیک روی کادر نیست.
              </p>
            </div>
          </div>

          <div className="flex gap-2">
            <Input
              ref={inputRef}
              className="font-mono [direction:ltr]"
              value={manual}
              onChange={(event) => setManual(normalizeBarcodeInput(event.target.value))}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  void handleScan(manual);
                }
              }}
              aria-label="بارکد یا شناسهٔ کالا"
              placeholder="بارکد، SKU یا کد فروشندگی…"
            />
            <Button
              size="icon"
              variant="outline"
              aria-label="جست‌وجوی کد"
              disabled={!manual.trim() || busy}
              onClick={() => void handleScan(manual)}
            >
              <Search className="size-4" />
            </Button>
          </div>

          <div className="flex flex-wrap gap-x-6 gap-y-3">
            <div className="flex items-center gap-2">
              <Switch
                id="label-scanner-armed"
                checked={armed}
                onChange={(event) => setArmed(event.target.checked)}
              />
              <Label htmlFor="label-scanner-armed">دریافت خودکار از اسکنر</Label>
            </div>
            <div className="flex items-center gap-2">
              <Switch
                id="label-scanner-auto-add"
                checked={autoAdd}
                onChange={(event) => setAutoAdd(event.target.checked)}
              />
              <Label htmlFor="label-scanner-auto-add">افزودن خودکار به صف چاپ</Label>
            </div>
          </div>

          {busy ? (
            <div className="h-1 w-full overflow-hidden rounded-full bg-muted">
              <div className="h-full w-1/3 animate-pulse rounded-full bg-primary" />
            </div>
          ) : null}
          <BarcodeScanner onDetected={(code) => void handleScan(code)} />
        </div>
      </section>

      {result?.item ? (
        <ScannerResultCard
          item={result.item}
          scannedCode={result.code}
          onAdd={() => {
            addToQueue(result.item as LabelVariantRow);
            toast.success('به صف چاپ اضافه شد.');
          }}
        />
      ) : null}
      {result && !result.item ? (
        <Alert className="border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100">
          کدی با مقدار <b className="font-mono [direction:ltr]">{result.code}</b> در بارکد سایت، SKU و
          کدهای فروشندگی پیدا نشد.
        </Alert>
      ) : null}

      {history.length ? (
        <section className="rounded-xl border bg-card p-4">
          <div className="mb-3 flex items-center gap-2">
            <History className="size-4 text-muted-foreground" />
            <h3 className="text-sm font-semibold">اسکن‌های اخیر</h3>
          </div>
          <div className="divide-y">
            {history.map((entry) => (
              <div
                key={`${entry.code}-${entry.at}`}
                className="flex flex-wrap items-center gap-2 py-2"
              >
                <span className="min-w-36 font-mono text-xs [direction:ltr]">{entry.code}</span>
                <Button
                  size="icon"
                  variant="ghost"
                  className="size-8"
                  aria-label="کپی کد اسکن‌شده"
                  onClick={() =>
                    copyTextToClipboard(entry.code)
                      .then(() => toast.success('کد اسکن‌شده کپی شد.'))
                      .catch(() => toast.error('کپی کد ممکن نشد.'))
                  }
                >
                  <Copy className="size-3.5" />
                </Button>
                <span
                  className={`ms-auto max-w-[60%] truncate text-xs ${entry.found ? 'text-muted-foreground' : 'text-destructive'}`}
                >
                  {entry.title}
                </span>
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
