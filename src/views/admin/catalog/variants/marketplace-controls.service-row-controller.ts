'use client';
import { useEffect, useState } from 'react';
import {
  Box,
  Button,
  Chip,
  Divider,
  FormControlLabel,
  LinearProgress,
  Paper,
  Stack,
  Switch,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import Image from 'next/image';
import { toast } from 'sonner';
import { PATCH } from '@/services/http/client';
import JalaliDateField from '@/components/jalali-date-field';
import { toEnglishDigits } from '@/lib/jalali';
import digikala from '@/layout/assets/digikala.jpeg';
import snapp from '@/layout/assets/snapp.jpg';
import basalaam from '@/layout/assets/basalaam.png';
import type { VariantResponse } from './type';
import {
  Service,
  fa,
  parseLocalizedNumber,
  PanelMeta,
  PANELS,
  MarketplaceBadges,
} from './marketplace-controls';

export function useServiceRowController({
  service,
  label,
  icon,
  color,
  vendorId,
  barcode,
  dgkVariantId,
  price,
  quantity,
  discountPrice,
  active: initialActive,
  supportsActive,
  supportsDiscount,
  supportsDiscountTime,
  stockLimitMax,
  onUpdated,
}: {
  service: Service;
  label: string;
  icon: typeof digikala;
  color: PanelMeta['color'];
  vendorId: string;
  barcode: string;
  dgkVariantId?: number;
  price: number;
  quantity: number;
  discountPrice?: number;
  active?: boolean;
  supportsActive: boolean;
  supportsDiscount: boolean;
  supportsDiscountTime: boolean;
  stockLimitMax?: number;
  onUpdated?: (patch: { price?: number; stock?: number; active?: boolean }) => void;
}) {
  const [priceVal, setPriceVal] = useState(String(price ?? 0));
  const [stockVal, setStockVal] = useState(String(quantity ?? 0));
  const [discountVal, setDiscountVal] = useState(
    discountPrice && discountPrice > 0 && discountPrice < price ? String(discountPrice) : '',
  );
  const [discountPercentVal, setDiscountPercentVal] = useState('');
  const [startVal, setStartVal] = useState('');
  const [endVal, setEndVal] = useState('');
  const [busy, setBusy] = useState(false);
  // The marketplace values last confirmed by a successful push — shown as a chip
  // so the admin gets immediate visual feedback (the inputs alone don't prove the
  // value landed, and a stock of 0 looks unchanged otherwise).
  const [savedPrice, setSavedPrice] = useState(price ?? 0);
  const [savedStock, setSavedStock] = useState(quantity ?? 0);
  const [active, setActive] = useState(initialActive !== false);

  // The parent variant is refreshed after a worker push or a manual reload.
  // These are props, not one-time defaults: without syncing them here the row
  // kept showing the old marketplace value until the whole component remounted.
  useEffect(() => {
    if (busy) return;
    setPriceVal(String(price ?? 0));
    setStockVal(String(quantity ?? 0));
    setDiscountVal(
      discountPrice && discountPrice > 0 && discountPrice < price ? String(discountPrice) : '',
    );
    setSavedPrice(price ?? 0);
    setSavedStock(quantity ?? 0);
    setActive(initialActive !== false);
  }, [price, quantity, discountPrice, initialActive, busy]);

  function errorMessage(error: unknown, fallback: string) {
    if (error instanceof Error) return error.message;
    const data = (error as { data?: unknown })?.data;
    if (data && typeof data === 'object') {
      const message =
        (data as { message?: unknown; error?: unknown }).message ??
        (data as { message?: unknown; error?: unknown }).error;
      if (typeof message === 'string' && message.trim()) return message;
    }
    return fallback;
  }

  async function toggleActive(checked: boolean) {
    if (service === 'dgk' && (!dgkVariantId || !Number.isFinite(Number(dgkVariantId)))) {
      toast.error('شناسهٔ واریانت دیجی‌کالا برای تغییر وضعیت موجود نیست.');
      return;
    }
    setActive(checked); // optimistic
    setBusy(true);
    try {
      if (service === 'dgk') {
        // Activation has a durable Digikala-specific flow (safe stock,
        // size-guide repair, activation write, and read-back). Do not route it
        // through the generic price/stock endpoint, which only knows the
        // cached marketplace row and used to reject a stale active=false
        // snapshot before contacting Digikala.
        await PATCH(`/api/digikala/activation`, {
          vendorId,
          dgkVariantId,
          activation: checked,
        });
      } else {
        // Basalam and Snapp expose sellability through their stock mutation in
        // this admin flow: the shared API converts active=true to the safe
        // reservation-aware quantity and active=false to zero. Keep the same
        // UI control for all marketplaces instead of showing an editable row
        // that cannot change its listing state.
        await PATCH(`/api/marketplace/variant-control`, {
          service,
          vendorId,
          barcode,
          dgkVariantId,
          active: checked,
        });
      }
      toast.success(`${label}: ${checked ? 'فعال شد' : 'غیرفعال شد'}`);
      onUpdated?.({ active: checked });
    } catch (e) {
      setActive(!checked); // revert on failure
      toast.error(errorMessage(e, `${label}: خطا در تغییر وضعیت`));
    } finally {
      setBusy(false);
    }
  }

  async function send(payload: {
    price?: number;
    basePrice?: number;
    stock?: number;
    active?: boolean;
    discountPrice?: number;
    discountPercent?: number;
    discountStart?: string;
    discountEnd?: string;
  }) {
    if (payload.stock !== undefined && !Number.isInteger(Number(payload.stock))) {
      toast.error('موجودی مستقیم مارکت‌پلیس باید به‌صورت واحد کامل وارد شود.');
      return;
    }
    if (
      payload.stock !== undefined &&
      stockLimitMax !== undefined &&
      Number(payload.stock) > stockLimitMax
    ) {
      toast.error(`سقف موجودی برای این کالا ${stockLimitMax.toLocaleString('fa-IR')} عدد است.`);
      return;
    }
    setBusy(true);
    try {
      const res = await PATCH<{
        current?: { price?: number; quantity?: number } | null;
        confirmations?: Array<{
          observedPrice?: number;
          confirmations?: Array<{ observedPrice?: number }>;
        }>;
        marketplaceDifferenceNotice?: string;
      }>(`/api/marketplace/variant-control`, {
        service,
        vendorId,
        barcode,
        dgkVariantId,
        ...payload,
      });
      const observedDiscount = (res.confirmations ?? [])
        .flatMap((item) => [
          item.observedPrice,
          ...(item.confirmations ?? []).map((entry) => entry.observedPrice),
        ])
        .find((value) => Number.isFinite(Number(value)));
      if (
        (payload.discountPrice !== undefined || payload.discountPercent !== undefined) &&
        observedDiscount === undefined
      ) {
        throw new Error(`${label}: پاسخ تأییدشدهٔ قیمت تخفیف از سرویس دریافت نشد`);
      }
      toast.success(
        observedDiscount !== undefined
          ? `${label}: تخفیف با قیمت واقعی ${Number(observedDiscount).toLocaleString('fa-IR')} تأیید شد`
          : `${label}: به‌روزرسانی شد`,
      );
      // The provider-side edit is independent from the site ledger. Show the
      // observation policy without implying that a later scheduler run will
      // revert it automatically.
      if (res?.marketplaceDifferenceNotice) {
        toast.info(res.marketplaceDifferenceNotice, { duration: 8000 });
      }
      // Prefer the persisted value the server read back; fall back to the input
      // only if the record couldn't be re-read.
      const nextPrice = res?.current?.price ?? payload.price;
      const nextStock = res?.current?.quantity ?? payload.stock;
      if (nextPrice !== undefined) {
        setSavedPrice(nextPrice);
        setPriceVal(String(nextPrice));
      }
      if (nextStock !== undefined) {
        setSavedStock(nextStock);
        setStockVal(String(nextStock));
      }
      if (nextPrice !== undefined || nextStock !== undefined) {
        onUpdated?.({ price: nextPrice, stock: nextStock });
      }
    } catch (e) {
      toast.error(errorMessage(e, `${label}: خطا در به‌روزرسانی`));
    } finally {
      setBusy(false);
    }
  }

  const accent = color;

  return {
    service,
    label,
    icon,
    color,
    vendorId,
    barcode,
    dgkVariantId,
    price,
    quantity,
    discountPrice,
    supportsActive,
    supportsDiscount,
    supportsDiscountTime,
    stockLimitMax,
    onUpdated,
    priceVal,
    setPriceVal,
    stockVal,
    setStockVal,
    discountVal,
    setDiscountVal,
    discountPercentVal,
    setDiscountPercentVal,
    startVal,
    setStartVal,
    endVal,
    setEndVal,
    busy,
    setBusy,
    savedPrice,
    setSavedPrice,
    savedStock,
    setSavedStock,
    active,
    setActive,
    toggleActive,
    send,
    accent,
  };
}
