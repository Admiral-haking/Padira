'use client';
import { usePromotionVariantsController } from './promotions-spec.promotion-variants-controller';
import { renderPromotionVariants } from './promotions-spec.promotion-variants-view';

import { RefreshButton } from '@/components/refresh';
import {
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControlLabel,
  IconButton,
  LinearProgress,
  Menu,
  MenuItem,
  Pagination,
  Skeleton,
  Stack,
  Tab,
  Tabs,
  Tooltip,
  Typography,
} from '@mui/material';
import LocalOfferRoundedIcon from '@mui/icons-material/LocalOfferRounded';
import MoreVertRoundedIcon from '@mui/icons-material/MoreVertRounded';
import DeleteRoundedIcon from '@mui/icons-material/DeleteRounded';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import DialogCloseButton from './dialog-close-button';
import { PageJumper } from '@/components/search/pagination';

import type { Promotion, PromotionVariant, EligibleVariant } from './promotions-spec-types';
import { formatDate, toman, STATUS_LABELS, callProxy } from './promotions-spec-helpers';

// ─── Join Variants Dialog ────────────────────────────────────────────────────

export function JoinVariantsDialog({
  open,
  onClose,
  vendorId,
  promotion,
  onJoined,
}: {
  open: boolean;
  onClose: () => void;
  vendorId: string;
  promotion: Promotion | null;
  onJoined: () => void;
}) {
  const [eligible, setEligible] = useState<EligibleVariant[]>([]);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [submitting, setSubmitting] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!open || !promotion) return;
    setEligible([]);
    setSelected(new Set());
    setLoading(true);
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    // Eligible variants that can be joined to this promotion. The correct DGK
    // path is `.../variants/eligible` (the previous `/eligible-variants` 404'd
    // every time, so the list was always empty).
    callProxy(
      vendorId,
      'GET',
      `pricing/promotions/${promotion.id}/variants/eligible?page=1&size=100`,
      undefined,
      ctrl.signal,
    )
      .then((json) => {
        const d = json?.data?.data ?? json?.data ?? {};
        const rawItems = d?.items ?? (Array.isArray(d) ? d : []);
        // Map DGK field names to our interface
        const mapped: EligibleVariant[] = (rawItems as Record<string, unknown>[]).map((it) => ({
          id: Number(it.product_variant_id ?? it.id ?? 0),
          title: String(it.product_variant_title ?? it.title ?? ''),
          product_title: String(it.product_variant_title ?? it.title ?? ''),
          product_image: String(it.image_link ?? it.image ?? ''),
          price: Number(it.selling_price ?? 0),
          selling_price: Number(it.selling_price ?? 0),
          discount_percent: Number(it.min_incredible_discount ?? it.min_category_discount ?? 0),
        }));
        setEligible(mapped);
      })
      .catch((err) => {
        if (err.name !== 'AbortError') {
          // 404 means endpoint not available for this promotion — show empty gracefully
          setEligible([]);
        }
      })
      .finally(() => setLoading(false));
    return () => ctrl.abort();
  }, [open, promotion, vendorId]);

  function toggle(id: number) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function handleJoin() {
    if (!promotion || selected.size === 0) return;
    setSubmitting(true);
    // DGK expects { data: [{ variant_id, promotion_price, order_limit, price_limit }] }.
    // Default the promotion price to the minimum required discount off the
    // current selling price (a valid, conservative offer the seller can refine).
    const data = Array.from(selected).map((variant_id) => {
      const v = eligible.find((e) => e.id === variant_id);
      const sell = Math.max(0, Number(v?.selling_price) || 0);
      const disc = Math.max(0, Number(v?.discount_percent) || 0);
      const promotion_price = disc > 0 ? Math.floor((sell * (100 - disc)) / 100) : sell;
      return { variant_id, promotion_price, order_limit: 1, price_limit: 1 };
    });
    callProxy(vendorId, 'POST', `pricing/promotions/${promotion.id}/variants`, { data })
      .then(() => {
        toast.success('واریانت‌ها به کمپین اضافه شدند');
        onJoined();
        onClose();
      })
      .catch((err) => toast.error(`خطا: ${err.message}`))
      .finally(() => setSubmitting(false));
  }

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ position: 'relative', pr: 6 }}>
        افزودن واریانت به کمپین: {promotion?.title ?? promotion?.name}
        <DialogCloseButton onClose={onClose} />
      </DialogTitle>
      <DialogContent dividers>
        {loading ? (
          <Stack spacing={1}>
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} height={56} />
            ))}
          </Stack>
        ) : eligible.length === 0 ? (
          <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>
            واریانت واجد شرایطی یافت نشد
          </Typography>
        ) : (
          <Stack spacing={1}>
            {eligible.map((v) => (
              <Stack
                key={v.id}
                direction="row"
                alignItems="center"
                gap={1.5}
                sx={{
                  p: 1,
                  borderRadius: 1,
                  border: 1,
                  borderColor: selected.has(v.id) ? 'primary.main' : 'divider',
                  bgcolor: selected.has(v.id) ? 'primary.50' : 'transparent',
                  cursor: 'pointer',
                }}
                onClick={() => toggle(v.id)}
              >
                {v.product_image && (
                  <Box
                    component="img"
                    src={v.product_image}
                    width={40}
                    height={40}
                    sx={{ borderRadius: 0.5, flexShrink: 0 }}
                  />
                )}
                <Stack flex={1} spacing={0.2}>
                  <Typography variant="body2" fontWeight={600}>
                    {v.product_title ?? v.title}
                  </Typography>
                  {v.selling_price && (
                    <Typography variant="caption" color="text.secondary">
                      قیمت: {toman(v.selling_price)} تومان
                      {v.discount_percent ? ` · ${v.discount_percent}% تخفیف` : ''}
                    </Typography>
                  )}
                </Stack>
                <Chip
                  size="small"
                  label={selected.has(v.id) ? 'انتخاب شده' : 'انتخاب'}
                  color={selected.has(v.id) ? 'primary' : 'default'}
                  variant={selected.has(v.id) ? 'filled' : 'outlined'}
                />
              </Stack>
            ))}
          </Stack>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={submitting}>
          بازگشت
        </Button>
        <Button
          variant="contained"
          disabled={selected.size === 0 || submitting}
          onClick={handleJoin}
          startIcon={
            submitting ? <CircularProgress size={14} color="inherit" /> : <AddRoundedIcon />
          }
        >
          افزودن {selected.size > 0 ? `(${selected.size})` : ''}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

// ─── Promotion Variants Panel ───────────────────────────────────────────────

function PromotionVariants({ vendorId, promotion }: { vendorId: string; promotion: Promotion }) {
  const model = usePromotionVariantsController({ vendorId, promotion });
  return renderPromotionVariants(model);
}

// ─── Promotion Row ──────────────────────────────────────────────────────────

export function PromotionRow({
  promo,
  vendorId,
  expanded,
  onToggle,
}: {
  promo: Promotion;
  vendorId: string;
  expanded: boolean;
  onToggle: () => void;
}) {
  const st = STATUS_LABELS[promo.status ?? ''] ?? {
    label: promo.status ?? '—',
    color: 'default' as const,
  };

  return (
    <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 2, overflow: 'hidden' }}>
      <Stack
        direction="row"
        gap={1.5}
        alignItems="center"
        sx={{ p: 1.5, cursor: 'pointer', '&:hover': { bgcolor: 'action.hover' } }}
        onClick={onToggle}
      >
        <Box
          component={LocalOfferRoundedIcon}
          sx={{ color: 'primary.main', fontSize: 20, flexShrink: 0 }}
        />
        <Stack flex={1} spacing={0.3}>
          <Typography variant="body2" fontWeight={700}>
            {promo.title ?? promo.name ?? `کمپین #${promo.id}`}
          </Typography>
          <Stack direction="row" gap={1} flexWrap="wrap">
            <Chip size="small" label={st.label} color={st.color} />
            {promo.type && <Chip size="small" label={promo.type} variant="outlined" />}
            {promo.discount_percent && (
              <Chip
                size="small"
                label={`${promo.discount_percent}% تخفیف`}
                color="secondary"
                variant="outlined"
              />
            )}
            {promo.start_at && (
              <Typography variant="caption" color="text.secondary">
                از {formatDate(promo.start_at)}
                {promo.end_at ? ` تا ${formatDate(promo.end_at)}` : ''}
              </Typography>
            )}
            {promo.joined_variants_count != null && (
              <Typography variant="caption" color="text.secondary">
                · {promo.joined_variants_count} واریانت
              </Typography>
            )}
          </Stack>
        </Stack>
        <Typography variant="caption" color="primary">
          {expanded ? 'بستن ▲' : 'مشاهده واریانت‌ها ▼'}
        </Typography>
      </Stack>
      {expanded && (
        <>
          <Divider />
          <Box sx={{ p: 1.5, bgcolor: 'action.hover' }}>
            <PromotionVariants vendorId={vendorId} promotion={promo} />
          </Box>
        </>
      )}
    </Box>
  );
}

// ─── Main Component ─────────────────────────────────────────────────────────

export default function PromotionsSpec({ vendorId }: { vendorId: string }) {
  const [tab, setTab] = useState<'active' | 'eligible' | 'unjoined'>('active');
  const [items, setItems] = useState<Promotion[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const ENDPOINTS: Record<typeof tab, string> = {
    active: 'pricing/promotions',
    eligible: 'pricing/promotions/eligible',
    unjoined: 'pricing/promotions/unjoined',
  };

  function load() {
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setLoading(true);
    setError(null);
    const params = new URLSearchParams({ page: String(page), size: '20' });
    callProxy(vendorId, 'GET', `${ENDPOINTS[tab]}?${params}`, undefined, ctrl.signal)
      .then((json) => {
        const data = json?.data?.data ?? json?.data ?? {};
        setItems(data?.items ?? (Array.isArray(data) ? data : []));
        setTotalPages(Math.max(1, data?.pager?.total_pages ?? 1));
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
  }, [tab, page, vendorId]);

  const tabLabels: { key: typeof tab; label: string }[] = [
    { key: 'active', label: 'کمپین‌های فعال' },
    { key: 'eligible', label: 'واجد شرایط' },
    { key: 'unjoined', label: 'نپیوسته' },
  ];

  return (
    <Container maxWidth={false} sx={{ my: 4, px: { xs: 1, md: 3 } }}>
      {loading && <LinearProgress />}

      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        alignItems={{ xs: 'stretch', sm: 'center' }}
        justifyContent="space-between"
        gap={1.5}
        sx={{ mb: 2 }}
      >
        <Stack>
          <Typography variant="h6" fontWeight={800}>
            کمپین‌های تخفیفاتی دیجی‌کالا
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {items.length} مورد
          </Typography>
        </Stack>
        <RefreshButton disabled={loading} onClick={load} />
      </Stack>

      <Tabs
        value={tab}
        onChange={(_, v) => {
          setTab(v);
          setPage(1);
          setExpandedId(null);
        }}
        sx={{ mb: 2 }}
      >
        {tabLabels.map((t) => (
          <Tab key={t.key} value={t.key} label={t.label} />
        ))}
      </Tabs>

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

      {loading && items.length === 0 ? (
        <Stack spacing={1.5}>
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} height={70} sx={{ borderRadius: 2 }} />
          ))}
        </Stack>
      ) : (
        <Stack spacing={1.5}>
          {items.map((promo) => (
            <PromotionRow
              key={promo.id}
              promo={promo}
              vendorId={vendorId}
              expanded={expandedId === promo.id}
              onToggle={() => setExpandedId((v) => (v === promo.id ? null : promo.id))}
            />
          ))}
          {!loading && items.length === 0 && (
            <Stack alignItems="center" spacing={1} sx={{ py: 6 }}>
              <Typography variant="subtitle2" color="text.secondary">
                کمپینی یافت نشد
              </Typography>
            </Stack>
          )}
        </Stack>
      )}

      {totalPages > 1 && (
        <Stack alignItems="center" sx={{ mt: 3 }}>
          <Pagination
            page={page}
            count={totalPages}
            onChange={(_, n) => {
              setPage(n);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
          <PageJumper
            pages={totalPages}
            onJump={(p) => {
              setPage(p);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        </Stack>
      )}
    </Container>
  );
}
