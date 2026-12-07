'use client';
import { useSmartDiscountsTabController } from './pricing-spec.smart-discounts-tab-controller';
import { renderSmartDiscountsTab } from './pricing-spec.smart-discounts-tab-view';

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
  IconButton,
  LinearProgress,
  Pagination,
  Skeleton,
  Stack,
  Tab,
  Tabs,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import DeleteRoundedIcon from '@mui/icons-material/DeleteRounded';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import TrendingUpRoundedIcon from '@mui/icons-material/TrendingUpRounded';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import DialogCloseButton from './dialog-close-button';
import BuyboxTab from './pricing-spec.buybox-tab';
import { PageJumper } from '@/components/search/pagination';

import type { SmartDiscountVariant, EligibleVariant, PriceSuggestion } from './pricing-spec-types';
import { toman, callProxy } from './pricing-spec-helpers';

// ─── Create Smart Discount Dialog ────────────────────────────────────────────

function EligibleVariantRow({
  variant,
  selectedPercent,
  onToggle,
  onPercentChange,
}: {
  variant: EligibleVariant;
  selectedPercent?: number;
  onToggle: (variantId: number, defaultPct: number) => void;
  onPercentChange: (variantId: number, pct: number) => void;
}) {
  const vid = variant.variant_id ?? variant.id ?? 0;
  const isSelected = selectedPercent !== undefined;

  return (
    <Stack
      direction="row"
      alignItems="center"
      gap={1.5}
      sx={{
        p: 1,
        borderRadius: 1,
        border: 1,
        borderColor: isSelected ? 'secondary.main' : 'divider',
        bgcolor: isSelected ? 'secondary.50' : 'transparent',
      }}
    >
      <Box
        sx={{ cursor: 'pointer', display: 'flex', flex: 1, gap: 1.5, alignItems: 'center' }}
        onClick={() => onToggle(vid, variant.min_discount_percent ?? 10)}
      >
        {variant.product_image && (
          <Box
            component="img"
            src={variant.product_image}
            width={40}
            height={40}
            sx={{ borderRadius: 0.5, flexShrink: 0 }}
          />
        )}
        <Stack flex={1} spacing={0.2}>
          <Typography variant="body2" fontWeight={600}>
            {variant.product_title ?? variant.title}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {variant.selling_price ? `${toman(variant.selling_price)} تومان ` : ''}
            {variant.min_discount_percent ? `· حداقل ${variant.min_discount_percent}%` : ''}
            {variant.max_discount_percent ? ` - حداکثر ${variant.max_discount_percent}%` : ''}
          </Typography>
        </Stack>
      </Box>
      {isSelected && (
        <TextField
          size="small"
          label="درصد"
          type="number"
          value={selectedPercent}
          onChange={(event) => {
            const pct = Math.max(1, Math.min(90, Number(event.target.value)));
            onPercentChange(vid, pct);
          }}
          slotProps={{ htmlInput: { min: 1, max: 90, step: 1 } }}
          sx={{ width: 80 }}
          onClick={(event) => event.stopPropagation()}
        />
      )}
      <Chip
        size="small"
        label={isSelected ? 'انتخاب شده' : 'انتخاب'}
        color={isSelected ? 'secondary' : 'default'}
        variant={isSelected ? 'filled' : 'outlined'}
        onClick={() => onToggle(vid, variant.min_discount_percent ?? 10)}
      />
    </Stack>
  );
}

export function CreateSmartDiscountDialog({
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
  const [eligible, setEligible] = useState<EligibleVariant[]>([]);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<Map<number, number>>(new Map()); // variant_id -> discount_percent
  const [submitting, setSubmitting] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!open) return;
    setEligible([]);
    setSelected(new Map());
    setLoading(true);
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    callProxy(
      vendorId,
      'GET',
      'pricing/smart-discount/variants/eligible?page=1&size=100',
      undefined,
      ctrl.signal,
    )
      .then((json) => {
        const d = json?.data?.data ?? json?.data ?? {};
        const rawItems: Record<string, unknown>[] = d?.items ?? (Array.isArray(d) ? d : []);
        // Map DGK field names to EligibleVariant interface
        const mapped: EligibleVariant[] = rawItems.map((it) => ({
          id: Number(it.product_variant_id ?? it.id ?? 0),
          variant_id: Number(it.product_variant_id ?? it.id ?? 0),
          title: String(it.product_variant_title ?? it.title ?? ''),
          product_title: String(it.product_variant_title ?? it.title ?? ''),
          product_image: String(it.image_link ?? it.image ?? ''),
          selling_price: Number(it.selling_price ?? 0),
          min_discount_percent: Number(it.min_incredible_discount ?? it.min_category_discount ?? 0),
          max_discount_percent: Number(it.max_allowable_price ?? 0) > 0 ? 90 : 90,
          current_discount_percent: Number(it.cash_discount ?? 0),
        }));
        setEligible(mapped);
      })
      .catch((err) => {
        if (err.name !== 'AbortError') toast.error(`خطا: ${err.message}`);
      })
      .finally(() => setLoading(false));
    return () => ctrl.abort();
  }, [open, vendorId]);

  function toggleSelect(variantId: number, defaultPct: number) {
    setSelected((prev) => {
      const next = new Map(prev);
      if (next.has(variantId)) next.delete(variantId);
      else next.set(variantId, defaultPct || 10);
      return next;
    });
  }

  function updateSelectedPercent(variantId: number, pct: number) {
    setSelected((prev) => new Map(prev).set(variantId, pct));
  }

  function handleCreate() {
    if (selected.size === 0) return;
    setSubmitting(true);
    const byVariantId = new Map(eligible.map((item) => [item.variant_id, item]));
    const startAt = new Date();
    const endAt = new Date(startAt.getTime() + 30 * 24 * 3600_000);
    const data = Array.from(selected.entries()).map(([variant_id, pct]) => {
      const item = byVariantId.get(variant_id);
      const sellingPrice = Math.max(0, Number(item?.selling_price ?? 0) || 0);
      // Digikala requires the promotion price to end with two zeros (multiple of 100 Rial).
      const promotionPrice =
        Math.floor((sellingPrice * (100 - Math.max(1, pct))) / 100 / 100) * 100;
      return {
        variantId: variant_id,
        promotionPrice,
        limit: 1,
        orderLimit: 1,
        startAt: startAt.toISOString(),
        endAt: endAt.toISOString(),
      };
    });
    if (data.some((item) => item.promotionPrice <= 0)) {
      toast.error('قیمت فروش بعضی تنوع‌ها از دیجی‌کالا دریافت نشده است');
      setSubmitting(false);
      return;
    }
    callProxy(vendorId, 'POST', 'pricing/smart-discount/variants/batch', { data })
      .then(() => {
        toast.success('تخفیف هوشمند ایجاد شد');
        onCreated();
        onClose();
      })
      .catch((err) => toast.error(`خطا: ${err.message}`))
      .finally(() => setSubmitting(false));
  }

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ position: 'relative', pr: 6 }}>
        ایجاد تخفیف هوشمند
        <DialogCloseButton onClose={onClose} />
      </DialogTitle>
      <DialogContent dividers>
        {loading ? (
          <Stack spacing={1}>
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} height={60} />
            ))}
          </Stack>
        ) : eligible.length === 0 ? (
          <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>
            واریانت واجد شرایطی یافت نشد
          </Typography>
        ) : (
          <Stack spacing={1}>
            {eligible.map((variant) => {
              const vid = variant.variant_id ?? variant.id ?? 0;
              return (
                <EligibleVariantRow
                  key={vid}
                  variant={variant}
                  selectedPercent={selected.get(vid)}
                  onToggle={toggleSelect}
                  onPercentChange={updateSelectedPercent}
                />
              );
            })}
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
          onClick={handleCreate}
          startIcon={
            submitting ? <CircularProgress size={14} color="inherit" /> : <AddRoundedIcon />
          }
        >
          ایجاد ({selected.size})
        </Button>
      </DialogActions>
    </Dialog>
  );
}

// ─── Smart Discounts Tab ─────────────────────────────────────────────────────

function SmartDiscountsTab({ vendorId }: { vendorId: string }) {
  const model = useSmartDiscountsTabController({ vendorId });
  return renderSmartDiscountsTab(model);
}

// ─── Price Suggestion Tab ────────────────────────────────────────────────────

/**
 * Kept as a thin wrapper: the buy-box tab now lives in
 * `pricing-spec.buybox-tab.tsx` and uses Digikala's own price-suggestion
 * endpoints instead of the non-existent `buy_box_price` list field.
 */
export function PriceSuggestionTab({ vendorId }: { vendorId: string }) {
  return <BuyboxTab vendorId={vendorId} />;
}

// ─── Main Component ─────────────────────────────────────────────────────────

export default function PricingSpec({ vendorId }: { vendorId: string }) {
  const [tab, setTab] = useState<'smart' | 'buybox'>('smart');

  return (
    <Container maxWidth={false} sx={{ my: 4, px: { xs: 1, md: 3 } }}>
      <Stack direction="row" alignItems="center" gap={1.5} sx={{ mb: 2 }}>
        <TrendingUpRoundedIcon color="primary" />
        <Typography variant="h6" fontWeight={800}>
          قیمت‌گذاری و تخفیف هوشمند
        </Typography>
      </Stack>

      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 3 }}>
        <Tab value="smart" label="تخفیف هوشمند" />
        <Tab value="buybox" label="پیشنهاد قیمت بای‌باکس" />
      </Tabs>

      {tab === 'smart' && <SmartDiscountsTab vendorId={vendorId} />}
      {tab === 'buybox' && <PriceSuggestionTab vendorId={vendorId} />}
    </Container>
  );
}
