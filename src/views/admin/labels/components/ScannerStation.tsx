'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  Box,
  Chip,
  FormControlLabel,
  IconButton,
  LinearProgress,
  Paper,
  Stack,
  Switch,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import {
  ContentCopyRounded,
  HistoryRounded,
  QrCodeScannerRounded,
  SearchRounded,
} from '@mui/icons-material';
import { toast } from 'sonner';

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

  // Keep the manual field ready so a scanner aimed at it works immediately.
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  return (
    <Stack spacing={2}>
      <Paper
        elevation={0}
        sx={{ p: { xs: 1.5, md: 2 }, borderRadius: 2, border: 1, borderColor: 'divider' }}
      >
        <Stack spacing={1.5}>
          <Stack direction="row" alignItems="center" spacing={1}>
            <QrCodeScannerRounded color={armed ? 'success' : 'disabled'} />
            <Box sx={{ flex: 1 }}>
              <Typography variant="subtitle1" fontWeight={800}>
                لیبل‌خوان
              </Typography>
              <Typography variant="caption" color="text.secondary">
                اسکنر سیمی یا بی‌سیم (HID) را وصل کنید و بارکد بزنید — نیازی به کلیک روی کادر نیست.
              </Typography>
            </Box>
            <Chip
              size="small"
              color={armed ? 'success' : 'default'}
              label={armed ? 'آمادهٔ اسکن' : 'غیرفعال'}
            />
          </Stack>

          <Stack direction="row" spacing={1} alignItems="center">
            <TextField
              inputRef={inputRef}
              size="small"
              fullWidth
              value={manual}
              onChange={(event) => setManual(normalizeBarcodeInput(event.target.value))}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  void handleScan(manual);
                }
              }}
              placeholder="بارکد، SKU یا کد فروشندگی…"
              InputProps={{ sx: { fontFamily: 'monospace', direction: 'ltr' } }}
            />
            <Tooltip title="جست‌وجوی کد">
              <span>
                <IconButton
                  color="primary"
                  disabled={!manual.trim()}
                  onClick={() => void handleScan(manual)}
                >
                  <SearchRounded />
                </IconButton>
              </span>
            </Tooltip>
          </Stack>

          <Stack direction="row" spacing={2} flexWrap="wrap">
            <FormControlLabel
              control={
                <Switch size="small" checked={armed} onChange={(e) => setArmed(e.target.checked)} />
              }
              label={<Typography variant="body2">دریافت خودکار از اسکنر</Typography>}
            />
            <FormControlLabel
              control={
                <Switch
                  size="small"
                  checked={autoAdd}
                  onChange={(e) => setAutoAdd(e.target.checked)}
                />
              }
              label={<Typography variant="body2">افزودن خودکار به صف چاپ</Typography>}
            />
          </Stack>

          {busy && <LinearProgress />}
          <BarcodeScanner onDetected={(code) => void handleScan(code)} />
        </Stack>
      </Paper>

      {result?.item && (
        <ScannerResultCard
          item={result.item}
          scannedCode={result.code}
          onAdd={() => {
            addToQueue(result.item as LabelVariantRow);
            toast.success('به صف چاپ اضافه شد.');
          }}
        />
      )}
      {result && !result.item && (
        <Alert severity="warning" variant="outlined">
          کدی با مقدار <b style={{ fontFamily: 'monospace' }}>{result.code}</b> در بارکد سایت، SKU و
          کدهای فروشندگی پیدا نشد.
        </Alert>
      )}

      {history.length > 0 && (
        <Paper
          elevation={0}
          sx={{ p: { xs: 1.5, md: 2 }, borderRadius: 2, border: 1, borderColor: 'divider' }}
        >
          <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
            <HistoryRounded fontSize="small" color="action" />
            <Typography variant="subtitle2" fontWeight={800}>
              اسکن‌های اخیر
            </Typography>
          </Stack>
          <Stack spacing={0.5}>
            {history.map((entry) => (
              <Stack
                key={`${entry.code}-${entry.at}`}
                direction="row"
                spacing={1}
                alignItems="center"
                justifyContent="space-between"
                sx={{ py: 0.5, borderBottom: 1, borderColor: 'divider' }}
              >
                <Typography variant="caption" sx={{ fontFamily: 'monospace', direction: 'ltr' }}>
                  {entry.code}
                </Typography>
                <Tooltip title="کپی کد">
                  <IconButton
                    size="small"
                    onClick={() =>
                      copyTextToClipboard(entry.code)
                        .then(() => toast.success('کد اسکن‌شده کپی شد.'))
                        .catch(() => toast.error('کپی کد ممکن نشد.'))
                    }
                  >
                    <ContentCopyRounded fontSize="inherit" />
                  </IconButton>
                </Tooltip>
                <Typography
                  variant="caption"
                  color={entry.found ? 'text.secondary' : 'error.main'}
                  sx={{ maxWidth: '60%' }}
                >
                  {entry.title}
                </Typography>
              </Stack>
            ))}
          </Stack>
        </Paper>
      )}
    </Stack>
  );
}
