'use client';
import { useCreateBidDialogController } from './lightning-deal-spec.create-bid-dialog-controller';
import { renderCreateBidDialog } from './lightning-deal-spec.create-bid-dialog-view';

import { RefreshButton } from '@/components/refresh';
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  LinearProgress,
  MenuItem,
  Select,
  Skeleton,
  Stack,
  Tab,
  Tabs,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import BoltRoundedIcon from '@mui/icons-material/BoltRounded';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import DialogCloseButton from './dialog-close-button';

import type { LightningProduct, LightningVariant, LightningBid } from './lightning-deal-spec-types';
import { toman, callProxy, BID_STATUS } from './lightning-deal-spec-helpers';

// ─── Create Bid Dialog ────────────────────────────────────────────────────────

function CreateBidDialog({
  open,
  onClose,
  vendorId,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  vendorId: string;
  onCreated: () => void;
}) {
  const model = useCreateBidDialogController({ open, onClose, vendorId, onCreated });
  return renderCreateBidDialog(model);
}

// ─── Bids Tab ────────────────────────────────────────────────────────────────

export function BidsTab({ vendorId }: { vendorId: string }) {
  const [bids, setBids] = useState<LightningBid[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  function load() {
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setLoading(true);
    setError(null);
    callProxy(vendorId, 'GET', 'lightening-deal/bids', undefined, ctrl.signal)
      .then((json) => {
        const d = json?.data?.data ?? json?.data ?? {};
        const rawItems: Record<string, unknown>[] = d?.items ?? (Array.isArray(d) ? d : []);
        // The bid payload is flat; title/image/price/offPercent live inside the
        // nested `productVariants[0]` entry. Normalise into the row model.
        setBids(
          rawItems.map((raw) => {
            const pv = Array.isArray(raw.productVariants) ? raw.productVariants[0] : {};
            const v = pv as Record<string, unknown>;
            return {
              id: Number(raw.bidId ?? 0),
              bid_id: Number(raw.bidId ?? 0),
              promotion_id: Number(raw.promotionId ?? 0),
              product_id: Number(raw.productId ?? raw.dkp ?? 0),
              variant_id: Number(v.productVariantId ?? v.dkpc ?? 0),
              product_title: String(v.title ?? '') || undefined,
              product_image: String(v.image ?? '') || undefined,
              discount_percent: Number(v.offPercent ?? 0) || undefined,
              selling_price: Number(v.price ?? 0) || undefined,
              promotion_price: Number(v.promotionPrice ?? 0) || undefined,
              status: String(raw.status ?? ''),
              payment_method: String(raw.paymentMethod ?? ''),
              min_bid: Number(raw.minBid ?? 0) || undefined,
              max_bid: Number(raw.maxBid ?? 0) || undefined,
              auto_raise: Number(raw.autoRaise ?? 0) || undefined,
              final_bid_amount: Number(raw.finalBidAmount ?? 0) || undefined,
              bid_count: Number(raw.bidCount ?? 0) || undefined,
            };
          }),
        );
      })
      .catch((err) => {
        if (err.name !== 'AbortError') {
          setError(err.message);
          toast.error(`خطا: ${err.message}`);
        }
      })
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    load();
    return () => abortRef.current?.abort();
  }, [vendorId]);

  return (
    <Box>
      {loading && <LinearProgress sx={{ mb: 1 }} />}
      <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 2 }}>
        <Typography variant="subtitle2" color="text.secondary">
          {bids.length} پیشنهاد
        </Typography>
        <Stack direction="row" gap={1}>
          <RefreshButton disabled={loading} onClick={load} />
          <Button
            size="small"
            variant="contained"
            color="warning"
            startIcon={<AddRoundedIcon />}
            onClick={() => setCreateOpen(true)}
          >
            پیشنهاد جدید
          </Button>
        </Stack>
      </Stack>

      {error && (
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="space-between"
          gap={1}
          sx={{
            mb: 2,
            p: 2,
            border: 1,
            borderColor: 'error.light',
            borderRadius: 2,
            bgcolor: 'rgba(var(--mui-palette-error-mainChannel) / 0.08)',
          }}
        >
          <Typography variant="body2" color="error.main">
            {error}
          </Typography>
          <Button variant="outlined" color="error" size="small" onClick={load}>
            تلاش دوباره
          </Button>
        </Stack>
      )}

      <Stack spacing={1.5}>
        {loading && bids.length === 0
          ? Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} height={72} sx={{ borderRadius: 2 }} />
            ))
          : bids.map((bid, i) => {
              const st = BID_STATUS[bid.status ?? ''] ?? {
                label: bid.status ?? '—',
                color: 'default' as const,
              };
              return (
                <Stack
                  key={bid.id ?? bid.bid_id ?? i}
                  direction="row"
                  alignItems="center"
                  gap={1.5}
                  sx={{ p: 1.5, border: 1, borderColor: 'divider', borderRadius: 2 }}
                >
                  {bid.product_image && (
                    <Box
                      component="img"
                      src={bid.product_image}
                      width={44}
                      height={44}
                      sx={{ borderRadius: 0.5, flexShrink: 0 }}
                    />
                  )}
                  <Stack flex={1} spacing={0.3}>
                    <Typography variant="body2" fontWeight={600}>
                      {bid.product_title ?? bid.variant_title}
                    </Typography>
                    <Stack direction="row" gap={1} flexWrap="wrap">
                      <Chip size="small" label={st.label} color={st.color} />
                      {bid.discount_percent && (
                        <Chip
                          size="small"
                          label={`${bid.discount_percent}% تخفیف`}
                          color="warning"
                        />
                      )}
                      {bid.selling_price && (
                        <Typography variant="caption" color="text.secondary">
                          {toman(bid.selling_price)} تومان
                        </Typography>
                      )}
                      {bid.promotion_title && (
                        <Typography variant="caption" color="text.secondary">
                          {bid.promotion_title}
                        </Typography>
                      )}
                    </Stack>
                  </Stack>
                </Stack>
              );
            })}
        {!loading && bids.length === 0 && !error && (
          <Stack alignItems="center" spacing={1.5} sx={{ py: 6 }}>
            <BoltRoundedIcon sx={{ fontSize: 48, color: 'text.disabled' }} />
            <Typography variant="subtitle2" color="text.secondary">
              هیچ پیشنهادی ثبت نشده
            </Typography>
            <Button
              variant="contained"
              color="warning"
              onClick={() => setCreateOpen(true)}
              startIcon={<AddRoundedIcon />}
            >
              اولین پیشنهاد را ثبت کنید
            </Button>
          </Stack>
        )}
      </Stack>

      <CreateBidDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        vendorId={vendorId}
        onCreated={load}
      />
    </Box>
  );
}

// ─── Summary Tab ─────────────────────────────────────────────────────────────

export function SummaryTab({ vendorId }: { vendorId: string }) {
  const [data, setData] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  function load() {
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setLoading(true);
    setError(null);
    callProxy(vendorId, 'GET', 'lightening-deal/bidsSummary', undefined, ctrl.signal)
      .then((json) => {
        const d = json?.data?.data ?? json?.data ?? {};
        setData(typeof d === 'object' ? (d as Record<string, unknown>) : null);
      })
      .catch((err) => {
        if (err.name !== 'AbortError') setError(err.message);
      })
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    load();
    return () => abortRef.current?.abort();
  }, [vendorId]);

  if (loading && !data)
    return (
      <Stack spacing={1}>
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} height={44} />
        ))}
      </Stack>
    );
  if (error)
    return (
      <Typography variant="body2" color="error">
        {error}
      </Typography>
    );
  if (!data)
    return (
      <Typography variant="body2" color="text.secondary">
        داده‌ای یافت نشد
      </Typography>
    );

  return (
    <Stack spacing={1}>
      {Object.entries(data).map(([k, v]) => {
        if (v == null || typeof v === 'object') return null;
        return (
          <Stack
            key={k}
            direction="row"
            alignItems="center"
            justifyContent="space-between"
            sx={{ p: 1.5, border: 1, borderColor: 'divider', borderRadius: 1.5 }}
          >
            <Typography variant="body2" color="text.secondary">
              {k}
            </Typography>
            <Chip size="small" label={String(v)} color="warning" variant="outlined" />
          </Stack>
        );
      })}
    </Stack>
  );
}

// ─── Main Component ──────────────────────────────────────────────────────────

export default function LightningDealSpec({ vendorId }: { vendorId: string }) {
  const [tab, setTab] = useState<'bids' | 'summary'>('bids');

  return (
    <Container maxWidth={false} sx={{ my: 4, px: { xs: 1, md: 3 } }}>
      <Stack direction="row" alignItems="center" gap={1.5} sx={{ mb: 2 }}>
        <BoltRoundedIcon color="warning" />
        <Typography variant="h6" fontWeight={800}>
          معامله برق‌آسا (Lightning Deal)
        </Typography>
      </Stack>

      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 3 }}>
        <Tab value="bids" label="پیشنهادهای من" />
        <Tab value="summary" label="خلاصه" />
      </Tabs>

      {tab === 'bids' && <BidsTab vendorId={vendorId} />}
      {tab === 'summary' && <SummaryTab vendorId={vendorId} />}
    </Container>
  );
}
