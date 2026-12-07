'use client';

import { RefreshButton } from '@/components/refresh';
import { PageJumper } from '@/components/search/pagination';
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  LinearProgress,
  Pagination,
  Skeleton,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { callProxy } from './insight-helpers';
import { dgkGet, dgkRequest } from './dgk-proxy';
import { toman } from './insight-helpers';

interface BuyboxVariant {
  variantId: number;
  title: string;
  image?: string;
  sellingPrice: number;
  creditIncreasePercentage: number;
  isBuyboxWinner: boolean;
}

/**
 * Digikala's buy-box price suggestions.
 *
 * The tab used to print `buy_box_price` straight from the variants list as both
 * "winning price" and "suggested price", which is not a documented field — every
 * row showed «بای‌باکس: ۰ تومان». The suggestions come from their own endpoints:
 * `GET /pricing/buybox/price-suggestion/winning-price` and
 * `.../nth-rank-winning-price` (both keyed by `product_variant_id`).
 */
function BuyboxRow({ vendorId, variant }: { vendorId: string; variant: BuyboxVariant }) {
  const [winning, setWinning] = useState<number | null>(null);
  const [rankPrice, setRankPrice] = useState<number | null>(null);
  const [rank, setRank] = useState('1');
  const [busy, setBusy] = useState(false);

  async function fetchSuggestion(includeRank: boolean) {
    setBusy(true);
    try {
      const json = await callProxy(
        vendorId,
        `pricing/buybox/price-suggestion/winning-price?product_variant_id=${variant.variantId}`,
      );
      setWinning(Number(json?.data?.data?.suggested_price ?? 0) || null);
      if (includeRank) {
        const targetRank = Math.max(1, Number(rank) || 1);
        const ranked = await callProxy(
          vendorId,
          `pricing/buybox/price-suggestion/nth-rank-winning-price?product_variant_id=${variant.variantId}&target_rank=${targetRank}`,
        );
        setRankPrice(Number(ranked?.data?.data?.suggested_price ?? 0) || null);
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'خطا در دریافت پیشنهاد قیمت');
    } finally {
      setBusy(false);
    }
  }

  /** Apply a suggestion through the documented price write. */
  async function applyPrice(priceRial: number) {
    if (!(priceRial > 0)) return;
    setBusy(true);
    try {
      await dgkRequest(vendorId, 'PATCH', 'variants/selling-price', {
        body: {
          variant_id: variant.variantId,
          selling_price: priceRial,
          credit_increase_percentage: variant.creditIncreasePercentage,
        },
      });
      toast.success(`قیمت به ${toman(priceRial)} تومان تغییر کرد`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'خطا در تغییر قیمت');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Stack
      direction="row"
      alignItems="center"
      gap={1.5}
      sx={{
        p: 1.5,
        border: 1,
        borderColor: variant.isBuyboxWinner ? 'success.light' : 'divider',
        borderRadius: 2,
      }}
    >
      {variant.image && (
        <Box
          component="img"
          src={variant.image}
          width={44}
          height={44}
          sx={{ borderRadius: 0.5, flexShrink: 0 }}
        />
      )}
      <Stack flex={1} spacing={0.4} minWidth={0}>
        <Typography variant="body2" fontWeight={600}>
          {variant.title || `تنوع ${variant.variantId}`}
        </Typography>
        <Stack direction="row" gap={1} flexWrap="wrap" alignItems="center">
          <Typography variant="caption" color="text.secondary">
            قیمت شما: {toman(variant.sellingPrice)} تومان
          </Typography>
          {winning != null && (
            <Chip
              size="small"
              color="primary"
              variant="outlined"
              label={`پیشنهاد بای‌باکس: ${toman(winning)} ت`}
              onDelete={() => applyPrice(winning)}
              deleteIcon={<span title="اعمال این قیمت">✓</span>}
            />
          )}
          {rankPrice != null && (
            <Chip
              size="small"
              color="secondary"
              variant="outlined"
              label={`رتبه ${rank}: ${toman(rankPrice)} ت`}
              onDelete={() => applyPrice(rankPrice)}
              deleteIcon={<span title="اعمال این قیمت">✓</span>}
            />
          )}
          {variant.isBuyboxWinner && <Chip size="small" color="success" label="دارنده بای‌باکس" />}
        </Stack>
      </Stack>
      <TextField
        size="small"
        type="number"
        label="رتبه"
        value={rank}
        onChange={(e) => setRank(e.target.value)}
        slotProps={{ htmlInput: { min: 1, step: 1 } }}
        sx={{ width: 90 }}
      />
      <Button size="small" variant="outlined" disabled={busy} onClick={() => fetchSuggestion(true)}>
        {busy ? <CircularProgress size={14} /> : 'پیشنهاد قیمت'}
      </Button>
    </Stack>
  );
}

export default function BuyboxTab({ vendorId }: { vendorId: string }) {
  const [items, setItems] = useState<BuyboxVariant[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const abortRef = useRef<AbortController | null>(null);

  function load() {
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setLoading(true);
    setError(null);
    dgkGet<{ data?: { data?: Record<string, unknown> } }>(vendorId, 'variants', {
      query: { page, size: 30 },
      signal: ctrl.signal,
    })
      .then((json) => {
        const data = (json?.data?.data ?? {}) as Record<string, unknown>;
        const rawItems: Record<string, unknown>[] = Array.isArray(data?.items)
          ? (data.items as Record<string, unknown>[])
          : [];
        setItems(
          rawItems.map((it) => ({
            variantId: Number(it.product_variant_id ?? it.id ?? 0),
            title: String(it.title ?? it.product_title ?? ''),
            image: String(it.image_src ?? ''),
            sellingPrice: Number(it.price_sale ?? it.cash_selling_price ?? 0),
            creditIncreasePercentage: Number(it.credit_increase_percentage ?? 0),
            isBuyboxWinner: Boolean(it.is_buy_box_winner || it.is_seller_buy_box_winner),
          })),
        );
        const pager = (data?.pager ?? {}) as Record<string, number>;
        setTotalPages(Math.max(1, Number(pager.total_pages ?? 1)));
      })
      .catch((err) => {
        if (err?.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'خطا در بارگیری تنوع‌ها');
      })
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    load();
    return () => abortRef.current?.abort();
  }, [page, vendorId]);

  return (
    <Box>
      {loading && <LinearProgress sx={{ mb: 1 }} />}
      <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 2 }}>
        <Typography variant="subtitle2" color="text.secondary">
          پیشنهاد قیمت بای‌باکس — با کلیک روی علامت ✓ هر پیشنهاد، همان قیمت اعمال می‌شود.
        </Typography>
        <RefreshButton disabled={loading} onClick={load} />
      </Stack>

      {error && (
        <Typography variant="body2" color="error.main" sx={{ mb: 2 }}>
          {error}
        </Typography>
      )}

      <Stack spacing={1.5}>
        {loading && !items.length
          ? Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} height={72} sx={{ borderRadius: 2 }} />
            ))
          : items.map((variant) => (
              <BuyboxRow key={variant.variantId} vendorId={vendorId} variant={variant} />
            ))}
        {!loading && !items.length && !error && (
          <Typography
            variant="subtitle2"
            color="text.secondary"
            sx={{ py: 4, textAlign: 'center' }}
          >
            تنوعی برای نمایش نیست
          </Typography>
        )}
      </Stack>

      {totalPages > 1 && (
        <Stack alignItems="center" sx={{ mt: 3 }}>
          <Pagination page={page} count={totalPages} onChange={(_, n) => setPage(n)} />
          <PageJumper pages={totalPages} onJump={setPage} />
        </Stack>
      )}
    </Box>
  );
}
