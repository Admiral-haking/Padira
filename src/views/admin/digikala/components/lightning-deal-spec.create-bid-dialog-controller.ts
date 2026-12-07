'use client';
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
import { BidsTab, SummaryTab } from './lightning-deal-spec';

type BidPromotion = {
  promotionId: number;
  label: string;
  startAt?: string;
  endAt?: string;
  minAllowableBid?: number;
  maxAllowableBid?: number;
};

export function useCreateBidDialogController({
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
  const [products, setProducts] = useState<LightningProduct[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<LightningProduct | null>(null);
  const [variants, setVariants] = useState<LightningVariant[]>([]);
  const [selectedVariantId, setSelectedVariantId] = useState<number | ''>('');
  const [discountPct, setDiscountPct] = useState<number>(10);
  const [loadingVariants, setLoadingVariants] = useState(false);
  const [promotions, setPromotions] = useState<BidPromotion[]>([]);
  const [selectedPromotionId, setSelectedPromotionId] = useState<number | ''>('');
  const [quantity, setQuantity] = useState<number>(1);
  const [autoRaise, setAutoRaise] = useState<number>(15);
  const [paymentMethod, setPaymentMethod] = useState<'wallet' | 'credit'>('wallet');
  const [submitting, setSubmitting] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!open) return;
    setProducts([]);
    setSelectedProduct(null);
    setVariants([]);
    setSelectedVariantId('');
    setLoadingProducts(true);
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    callProxy(vendorId, 'GET', 'lightening-deal/products', undefined, ctrl.signal)
      .then((json) => {
        const d = json?.data?.data ?? json?.data ?? {};
        setProducts(d?.items ?? (Array.isArray(d) ? d : []));
      })
      .catch((err) => {
        if (err.name !== 'AbortError') toast.error(`خطا: ${err.message}`);
      })
      .finally(() => setLoadingProducts(false));
    return () => ctrl.abort();
  }, [open, vendorId]);

  function handleSelectProduct(prod: LightningProduct) {
    setSelectedProduct(prod);
    setSelectedVariantId('');
    setSelectedPromotionId('');
    setPromotions([]);
    const pid = prod.product_id ?? prod.id;
    if (!pid) {
      setVariants(prod.variants ?? []);
      return;
    }
    setLoadingVariants(true);
    callProxy(vendorId, 'GET', `lightening-deal/products/${pid}`)
      .then((json) => {
        const d = json?.data?.data ?? json?.data ?? {};
        const rawV = d?.variants ?? d?.items ?? prod.variants ?? [];
        // GET /lightening-deal/products/{id} items use `id`, `price`,
        // `min_discount`, `max_allowable_price` — normalise to LightningVariant.
        setVariants(
          (Array.isArray(rawV) ? rawV : []).map((it: any) => ({
            id: Number(it.id ?? 0),
            variant_id: Number(it.id ?? 0),
            product_id: Number(it.product_id ?? pid ?? 0),
            title: String(it.title ?? ''),
            price: Number(it.price ?? 0),
            selling_price: Number(it.price ?? 0),
            min_discount_percent: Number(it.min_discount ?? 0) || 0,
            max_discount_percent: 90,
          })),
        );
      })
      .catch(() => setVariants(prod.variants ?? []))
      .finally(() => setLoadingVariants(false));

    // Promotions available for this product (grouped by date → timeslots).
    callProxy(vendorId, 'GET', `lightening-deal/promotions/${pid}`)
      .then((json) => {
        const d = json?.data?.data ?? json?.data ?? {};
        const dates = d?.items ?? (Array.isArray(d) ? d : []);
        const flat: BidPromotion[] = [];
        for (const date of dates) {
          const slots = date?.timeslots ?? {};
          for (const [, slot] of Object.entries(slots as Record<string, any>)) {
            if (!slot?.promotionId) continue;
            flat.push({
              promotionId: Number(slot.promotionId),
              label: `${date.startDate ?? ''} — ${slot.startAtTime ?? slot.startAt ?? ''} تا ${
                slot.endAtTime ?? slot.endAt ?? ''
              }`,
              startAt: slot.startAt,
              endAt: slot.endAt,
              minAllowableBid: Number(slot.minAllowableBid ?? slot.minBidToWin ?? 0) || undefined,
              maxAllowableBid: Number(slot.maxAllowableBid ?? 0) || undefined,
            });
          }
        }
        setPromotions(flat);
      })
      .catch(() => setPromotions([]));
  }

  function handleSubmit() {
    const vid = selectedVariantId;
    const promo = promotions.find((p) => p.promotionId === selectedPromotionId);
    if (!vid) {
      toast.error('واریانت را انتخاب کنید');
      return;
    }
    if (!promo) {
      toast.error('بازه معامله (پروموشن) را انتخاب کنید');
      return;
    }
    const variant =
      variants.find((v) => (v.variant_id ?? v.id) === vid) ?? ({} as LightningVariant);
    const productId = Number(
      selectedProduct?.product_id ?? selectedProduct?.id ?? variant.product_id ?? 0,
    );
    // Seller's offer price = variant selling price reduced by the chosen %,
    // floored to a multiple of 100 Rial as Digikala requires.
    const basePrice = Number(variant.selling_price ?? variant.price ?? 0);
    const promotionPrice =
      Math.floor((basePrice * (100 - Math.max(1, discountPct))) / 100 / 100) * 100;

    setSubmitting(true);
    callProxy(vendorId, 'POST', 'lightening-deal/bids', {
      bidsData: [
        {
          productVariantId: vid,
          productId,
          source: 'markito_manual',
          promotions: [
            {
              promotionId: promo.promotionId,
              promotionPrice,
              numberOfVariantsInPromotion: Math.max(1, quantity),
              minBid: promo.minAllowableBid ?? 0,
              autoRaise,
              upperBound: promo.maxAllowableBid ?? 0,
              paymentMethod,
            },
          ],
        },
      ],
    })
      .then(() => {
        toast.success('پیشنهاد معامله برق‌آسا ثبت شد');
        onCreated();
        onClose();
      })
      .catch((err) => toast.error(`خطا: ${err.message}`))
      .finally(() => setSubmitting(false));
  }

  const selectedVariant = variants.find((v) => (v.variant_id ?? v.id) === selectedVariantId);

  return {
    open,
    onClose,
    vendorId,
    onCreated,
    products,
    setProducts,
    loadingProducts,
    setLoadingProducts,
    selectedProduct,
    setSelectedProduct,
    variants,
    setVariants,
    selectedVariantId,
    setSelectedVariantId,
    discountPct,
    setDiscountPct,
    loadingVariants,
    setLoadingVariants,
    promotions,
    selectedPromotionId,
    setSelectedPromotionId,
    quantity,
    setQuantity,
    autoRaise,
    setAutoRaise,
    paymentMethod,
    setPaymentMethod,
    submitting,
    setSubmitting,
    abortRef,
    handleSelectProduct,
    handleSubmit,
    selectedVariant,
  };
}
