'use client';

import { useRef, useState, useEffect } from 'react';
import {
  AutoAwesomeRounded,
  DeleteSweepRounded,
  SendRounded,
  CloseRounded,
} from '@mui/icons-material';
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { axiosRequest, readableApiError, safeJson } from '@/utils/axios-request';

type Message = { role: 'user' | 'assistant'; content: string };
type ApplyDetail = {
  variantId?: string;
  barcode?: string;
  status: string;
  serviceResults?: Record<
    string,
    { status?: string; error?: string; vendorId?: string; barcode?: string }
  >;
  errors?: string[];
};

export default function VariantsAiAssistant({
  variantId,
  barcode,
  variantIds = [],
}: {
  variantId?: string;
  barcode?: string;
  variantIds?: string[];
}) {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'assistant',
      content: 'سلام. درباره وضعیت این واریانت، sync، خطاها و لاگ‌ها سؤال کنید.',
    },
  ]);
  const [input, setInput] = useState('');
  const [targetVariantId, setTargetVariantId] = useState(variantId ?? '');
  const [targetBarcode, setTargetBarcode] = useState(barcode ?? '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [applying, setApplying] = useState(false);
  const [applyMode, setApplyMode] = useState<'stock' | 'price' | 'both'>('both');
  const [applyResult, setApplyResult] = useState<string | null>(null);
  const [applyHasFailure, setApplyHasFailure] = useState(false);
  const [applyDetails, setApplyDetails] = useState<ApplyDetail[]>([]);
  const [open, setOpen] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const autoStartedRef = useRef<string>('');
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages, loading]);
  async function send(
    messageOverride?: string,
    identifiers?: { variantId?: string; barcode?: string },
  ) {
    const message = (messageOverride ?? input).trim();
    if (!message || loading) return;
    const next: Message[] = [...messages, { role: 'user', content: message }];
    setMessages(next);
    setInput('');
    setError(null);
    setLoading(true);
    try {
      const response = await axiosRequest('/api/admin/inventory-comparison/assistant', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message,
          variantId: (identifiers?.variantId ?? targetVariantId).trim() || undefined,
          barcode: (identifiers?.barcode ?? targetBarcode).trim() || undefined,
          history: next.slice(-12),
        }),
      });
      const payload = await safeJson<{ reply?: string }>(response);
      if (!response.ok || payload.error)
        throw new Error(
          readableApiError(payload.error, 'پاسخ دستیار ناموفق بود') ?? 'پاسخ دستیار ناموفق بود',
        );
      if ((payload as { action?: string }).action === 'auto-repair') {
        const actionPayload = payload as { results?: ApplyDetail[] };
        const results = actionPayload.results ?? [];
        const failed = results.filter((item) => item.status === 'rejected').length;
        setApplyDetails(results);
        setApplyHasFailure(failed > 0);
        setApplyResult(
          failed
            ? `اصلاح اجرا شد، اما ${failed} واریانت هنوز ناموفق است؛ جزئیات واقعی هر اتصال نمایش داده می‌شود.`
            : 'اصلاح خودکار اجرا شد و نتیجه‌ی واقعی هر اتصال تأیید شد.',
        );
      }
      setMessages(
        [...next, { role: 'assistant' as const, content: String(payload.reply ?? '') }].slice(-24),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در ارتباط با دستیار');
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    setTargetVariantId(variantId ?? '');
    setTargetBarcode(barcode ?? '');
    if (!variantId && !barcode) return;
    setOpen(true);
    const key = `${variantId ?? ''}|${barcode ?? ''}`;
    if (autoStartedRef.current === key) return;
    // The row view can remount while its data refreshes. Keep the automatic
    // repair idempotent in the browser as well, otherwise one click creates
    // several identical jobs and several repeated chat messages.
    try {
      const storageKey = `variants-assistant-auto:${key}`;
      const startedAt = Number(sessionStorage.getItem(storageKey) ?? 0);
      if (startedAt && Date.now() - startedAt < 30_000) return;
      sessionStorage.setItem(storageKey, String(Date.now()));
    } catch {
      // Private browsing/storage-disabled environments still use the ref guard.
    }
    autoStartedRef.current = key;
    void send(
      'این واریانت را بر اساس موجودی و قیمت سایت، رزروها، لاگ‌ها و read-back همه مارکت‌پلیس‌ها بررسی و هر مغایرت قابل اصلاح را خودکار اصلاح کن؛ نتیجه هر اتصال را جداگانه ثبت کن.',
      { variantId, barcode },
    );
    // The selected row is an explicit operational target; its first check is
    // automatic. Bulk page actions remain behind the confirmation controls.
  }, [variantId, barcode]);
  async function applyCurrentPage(mode = applyMode, requestedIds = variantIds) {
    if (!requestedIds.length || applying) return;
    const label = mode === 'stock' ? 'موجودی' : mode === 'price' ? 'قیمت' : 'موجودی و قیمت';
    if (!window.confirm(`اعمال ${label} برای ${requestedIds.length} واریانت انجام شود؟`)) return;
    setApplying(true);
    setApplyResult(null);
    setApplyHasFailure(false);
    setApplyDetails([]);
    setError(null);
    try {
      const response = await axiosRequest('/api/admin/inventory-comparison/assistant/apply', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirmed: true, variantIds: requestedIds, apply: mode }),
      });
      const payload = await safeJson<{
        succeeded?: number;
        failed?: number;
        results?: ApplyDetail[];
      }>(response);
      if (!response.ok || payload.error)
        throw new Error(
          readableApiError(payload.error, 'اعمال گروهی ناموفق بود') ?? 'اعمال گروهی ناموفق بود',
        );
      setApplyHasFailure(Number(payload.failed ?? 0) > 0);
      setApplyResult(
        `درخواست ${payload.succeeded} واریانت ثبت شد؛ ${payload.failed} مورد خطا داشت.`,
      );
      setApplyDetails(Array.isArray(payload.results) ? payload.results : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'اعمال گروهی ناموفق بود');
    } finally {
      setApplying(false);
    }
  }
  return (
    <>
      <Button
        variant="outlined"
        color="secondary"
        startIcon={<AutoAwesomeRounded />}
        onClick={() => setOpen(true)}
        sx={{ mt: 2, borderRadius: 2, fontWeight: 800 }}
      >
        دستیار هوشمند مغایرت‌گیری و sync
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} fullWidth maxWidth="md">
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1, pb: 1 }}>
          <AutoAwesomeRounded color="secondary" />
          <Box sx={{ flex: 1 }}>دستیار هوشمند تنوع محصولات</Box>
          <IconButton onClick={() => setOpen(false)} aria-label="بستن">
            <CloseRounded />
          </IconButton>
        </DialogTitle>
        <DialogContent dividers sx={{ p: 1.5 }}>
          <Paper
            variant="outlined"
            sx={{ p: 1.5, borderRadius: 2, borderColor: 'secondary.light' }}
          >
            <Stack direction="row" alignItems="center" spacing={1}>
              <AutoAwesomeRounded color="primary" />
              <Typography fontWeight={800} sx={{ flex: 1 }}>
                دستیار تنوع محصولات
              </Typography>
              <IconButton
                size="small"
                onClick={() => setMessages(messages.slice(0, 1))}
                aria-label="پاک کردن گفتگو"
              >
                <DeleteSweepRounded fontSize="small" />
              </IconButton>
            </Stack>
            <Typography variant="caption" color="text.secondary">
              واریانت انتخاب‌شده خودکار بررسی و اصلاح می‌شود؛ اعمال گروهی چند واریانت فقط با تأیید
              شما و ثبت job انجام می‌شود.
            </Typography>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ mt: 1 }}>
              <TextField
                size="small"
                label="شناسه واریانت"
                value={targetVariantId}
                onChange={(event) => setTargetVariantId(event.target.value)}
                inputProps={{ maxLength: 100 }}
              />
              <TextField
                size="small"
                label="بارکد"
                value={targetBarcode}
                onChange={(event) => setTargetBarcode(event.target.value)}
                inputProps={{ maxLength: 100 }}
              />
            </Stack>
            {variantIds.length > 0 && (
              <Stack direction="row" spacing={0.75} sx={{ mt: 1, flexWrap: 'wrap' }}>
                {targetVariantId.trim() && (
                  <Button
                    size="small"
                    color="success"
                    variant="contained"
                    onClick={() => void applyCurrentPage('both', [targetVariantId.trim()])}
                    disabled={applying}
                  >
                    اصلاح خودکار همین واریانت
                  </Button>
                )}
                <Button
                  size="small"
                  variant={applyMode === 'both' ? 'contained' : 'outlined'}
                  onClick={() => {
                    setApplyMode('both');
                    void applyCurrentPage('both');
                  }}
                  disabled={applying}
                >
                  موجودی و قیمت
                </Button>
                <Button
                  size="small"
                  variant={applyMode === 'stock' ? 'contained' : 'outlined'}
                  onClick={() => {
                    setApplyMode('stock');
                    void applyCurrentPage('stock');
                  }}
                  disabled={applying}
                >
                  فقط موجودی
                </Button>
                <Button
                  size="small"
                  variant={applyMode === 'price' ? 'contained' : 'outlined'}
                  onClick={() => {
                    setApplyMode('price');
                    void applyCurrentPage('price');
                  }}
                  disabled={applying}
                >
                  فقط قیمت
                </Button>
                {applying && (
                  <Typography variant="caption" sx={{ alignSelf: 'center' }}>
                    در حال ثبت و تأیید...
                  </Typography>
                )}
              </Stack>
            )}
            {applyResult && (
              <Alert severity={applyHasFailure ? 'warning' : 'success'} sx={{ mt: 1 }}>
                {applyResult}
              </Alert>
            )}
            {applyDetails.length > 0 && (
              <Stack spacing={0.35} sx={{ mt: 1, maxHeight: 180, overflowY: 'auto' }}>
                {applyDetails.flatMap((item) => {
                  const rows = Object.entries(item.serviceResults ?? {});
                  return rows.length
                    ? rows.map(([key, result]) => (
                        <Typography
                          key={`${item.variantId}-${key}`}
                          variant="caption"
                          color={result.status === 'succeeded' ? 'success.main' : 'error.main'}
                        >
                          {key}:{' '}
                          {result.status === 'succeeded'
                            ? 'تأیید شد'
                            : `ناموفق: ${result.error ?? 'خطای نامشخص'}`}
                        </Typography>
                      ))
                    : [
                        <Typography key={item.variantId} variant="caption" color="error.main">
                          {item.barcode ?? item.variantId}: {item.errors?.join('، ') ?? 'اعمال نشد'}
                        </Typography>,
                      ];
                })}
              </Stack>
            )}
            {error && (
              <Alert severity="error" sx={{ mt: 1 }}>
                {error}
              </Alert>
            )}
            <Stack ref={scrollRef} spacing={0.75} sx={{ maxHeight: 220, overflowY: 'auto', my: 1 }}>
              {messages.map((item, index) => (
                <Box
                  key={`${item.role}-${index}`}
                  sx={{
                    p: 1,
                    bgcolor: item.role === 'user' ? 'action.hover' : 'primary.50',
                    borderRadius: 1.5,
                    whiteSpace: 'pre-wrap',
                  }}
                >
                  <Typography variant="body2">{item.content}</Typography>
                </Box>
              ))}
            </Stack>
            <Stack
              direction="row"
              spacing={1}
              component="form"
              onSubmit={(event) => {
                event.preventDefault();
                void send();
              }}
            >
              <TextField
                fullWidth
                size="small"
                value={input}
                onChange={(event) => setInput(event.target.value)}
                disabled={loading}
                placeholder="مثلاً چرا موجودی این واریانت ست نمی‌شود؟"
              />
              <IconButton
                type="submit"
                color="primary"
                disabled={loading || !input.trim()}
                aria-label="ارسال"
              >
                <SendRounded />
              </IconButton>
            </Stack>
          </Paper>
        </DialogContent>
      </Dialog>
    </>
  );
}
