'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import axios from 'axios';
import Image from 'next/image';
import Link from 'next/link';
import AddShoppingCartRoundedIcon from '@mui/icons-material/AddShoppingCartRounded';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import ExpandMoreRoundedIcon from '@mui/icons-material/ExpandMoreRounded';
import LocalOfferRoundedIcon from '@mui/icons-material/LocalOfferRounded';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  CircularProgress,
  Divider,
  Stack,
  Typography,
} from '@mui/material';
import { toast } from 'sonner';

import CurrencyMark from '@/components/product/currency-mark';
import { useCart } from '@/hooks/cart/useCart';
import type { UpsellProduct, UpsellProductResponse } from '@/components/cart/cart-page-types';
import { PRICE_FORMATTER, formatPrice } from '@/components/cart/cart-page-helpers';

const BUNDLE_IMAGE_FALLBACK = '/posters/padira-category-tools.svg';

function BundleItemRow({
  item,
  selected,
  onToggle,
}: {
  item: UpsellProduct;
  selected: boolean;
  onToggle: (itemId: string) => void;
}) {
  return (
    <Stack
      direction={{ xs: 'column', sm: 'row' }}
      alignItems={{ xs: 'stretch', sm: 'center' }}
      gap={1.25}
      sx={{
        p: 1.25,
        borderRadius: 2,
        border: '1px solid',
        borderColor: selected
          ? 'rgba(var(--mui-palette-secondary-mainChannel) / 0.24)'
          : 'rgba(var(--mui-palette-primary-mainChannel) / 0.1)',
        bgcolor: selected
          ? 'rgba(var(--mui-palette-secondary-mainChannel) / 0.07)'
          : 'rgba(var(--mui-palette-background-paperChannel) / 0.9)',
      }}
    >
      <Stack direction="row" alignItems="center" gap={1.25} flex={1} minWidth={0}>
        <Checkbox checked={selected} onChange={() => onToggle(item.id)} />
        <Box
          sx={{
            position: 'relative',
            width: 68,
            height: 68,
            borderRadius: 2,
            overflow: 'hidden',
            bgcolor: 'rgba(var(--mui-palette-background-defaultChannel) / 0.86)',
            flexShrink: 0,
          }}
        >
          <Image
            src={item.imageUrl || BUNDLE_IMAGE_FALLBACK}
            alt={item.title}
            fill
            sizes="68px"
            style={{ objectFit: 'contain', padding: 6 }}
          />
        </Box>
        <Box minWidth={0} flex={1}>
          <Typography
            component={Link}
            href={`/product/${item.slug}`}
            sx={{
              display: 'block',
              color: 'text.primary',
              fontWeight: 700,
              textDecoration: 'none',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {item.title}
          </Typography>
          <Stack direction="row" alignItems="center" gap={1} flexWrap="wrap" sx={{ mt: 0.5 }}>
            <Stack direction="row" alignItems="center" gap={0.4}>
              <Typography fontWeight={800}>
                {PRICE_FORMATTER.format(Math.max(0, Math.floor(item.finalPrice)))}
              </Typography>
              <CurrencyMark size={17} />
            </Stack>
            {item.originalPrice && item.originalPrice > item.finalPrice ? (
              <Typography
                variant="body2"
                color="text.secondary"
                sx={{ textDecoration: 'line-through' }}
              >
                {formatPrice(item.originalPrice)}
              </Typography>
            ) : null}
          </Stack>
        </Box>
      </Stack>
      <Button
        component={Link}
        href={`/product/${item.slug}`}
        variant="outlined"
        size="small"
        sx={{ borderRadius: 999, fontWeight: 800 }}
      >
        مشاهده
      </Button>
    </Stack>
  );
}

function BundleSummary({
  selectedCount,
  totalFinal,
  totalSavings,
  onAdd,
}: {
  selectedCount: number;
  totalFinal: number;
  totalSavings: number;
  onAdd: () => void;
}) {
  if (selectedCount === 0) {
    return <Alert severity="info">برای ساخت باندل، حداقل یک کالای مکمل را انتخاب کنید.</Alert>;
  }

  return (
    <Stack spacing={1.25}>
      <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" gap={1}>
        <Stack direction="row" alignItems="center" gap={1}>
          <CheckCircleRoundedIcon color="success" fontSize="small" />
          <Typography variant="body2">
            {selectedCount} کالا برای افزودن گروهی انتخاب شده است.
          </Typography>
        </Stack>
        {totalSavings > 0 ? (
          <Stack direction="row" alignItems="center" gap={0.75}>
            <LocalOfferRoundedIcon color="error" fontSize="small" />
            <Typography variant="body2" color="error.main" fontWeight={700}>
              صرفه‌جویی: {formatPrice(totalSavings)}
            </Typography>
          </Stack>
        ) : null}
      </Stack>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        justifyContent="space-between"
        gap={1}
        alignItems={{ xs: 'stretch', sm: 'center' }}
        sx={{
          p: 1.25,
          borderRadius: 2,
          bgcolor: 'rgba(var(--mui-palette-secondary-mainChannel) / 0.08)',
          border: '1px solid rgba(var(--mui-palette-secondary-mainChannel) / 0.14)',
        }}
      >
        <Box>
          <Typography variant="caption" color="text.secondary">
            جمع باندل
          </Typography>
          <Stack direction="row" alignItems="center" gap={0.5}>
            <Typography variant="h6" fontWeight={900}>
              {PRICE_FORMATTER.format(Math.max(0, Math.floor(totalFinal)))}
            </Typography>
            <CurrencyMark size={19} />
          </Stack>
        </Box>
        <Button
          variant="contained"
          size="large"
          startIcon={<AddShoppingCartRoundedIcon />}
          onClick={onAdd}
          sx={{ borderRadius: 999, fontWeight: 800, px: 3 }}
        >
          افزودن باندل به سبد
        </Button>
      </Stack>
    </Stack>
  );
}

export default function ProductBundle({ productId }: { productId: string }) {
  const { addFixedLine, addPerUnitLine } = useCart();
  const [items, setItems] = useState<UpsellProduct[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const impressionLogged = useRef<Set<string>>(new Set());

  useEffect(() => {
    let active = true;
    setLoading(true);
    axios
      .get<UpsellProductResponse>(
        `/api/cart/suggestions?limit=4&cart=${encodeURIComponent(productId)}`,
        {
          headers: { 'Cache-Control': 'no-store' },
        },
      )
      .then((response) => response.data)
      .then((data) => {
        if (!active) return;
        const nextItems = Array.isArray(data?.products)
          ? data.products.filter((item) => item?.id !== productId && item?.inStock !== false)
          : [];
        setItems(nextItems);
        setSelectedIds(nextItems.slice(0, 2).map((item) => item.id));

        const freshImpressions = nextItems.filter((item) => !impressionLogged.current.has(item.id));
        freshImpressions.forEach((item) => impressionLogged.current.add(item.id));
        if (freshImpressions.length > 0) {
          void axios.post('/api/cart/suggestions/events', {
            events: freshImpressions.map((item) => ({
              source: 'pdp',
              event: 'impression',
              algo: item.algo ?? 'curated',
              productId: item.id,
              contextProductIds: [productId],
            })),
          });
        }
      })
      .catch(() => {
        if (active) {
          setItems([]);
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [productId]);

  const selectedItems = useMemo(
    () => items.filter((item) => selectedIds.includes(item.id)),
    [items, selectedIds],
  );

  const totalOriginal = selectedItems.reduce(
    (sum, item) => sum + (item.originalPrice ?? item.finalPrice),
    0,
  );
  const totalFinal = selectedItems.reduce((sum, item) => sum + item.finalPrice, 0);
  const totalSavings = Math.max(0, totalOriginal - totalFinal);

  function toggleItem(itemId: string) {
    setSelectedIds((current) =>
      current.includes(itemId) ? current.filter((id) => id !== itemId) : [...current, itemId],
    );
  }

  function addBundleToCart() {
    if (selectedItems.length === 0) {
      toast.error('حداقل یک کالای مکمل را انتخاب کنید.');
      return;
    }

    selectedItems.forEach((item) => {
      if (item.line.priceModel === 'per_unit') {
        addPerUnitLine(item.line, item.line.requestedQty ?? 1, item.line.requestedUnit);
      } else {
        addFixedLine(item.line, item.line.qty ?? 1);
      }
    });

    void axios.post('/api/cart/suggestions/events', {
      events: selectedItems.map((item) => ({
        source: 'pdp',
        event: 'add',
        algo: item.algo ?? 'curated',
        productId: item.id,
        contextProductIds: [productId],
      })),
    });

    toast.success(`${selectedItems.length} کالای مکمل به سبد اضافه شد.`);
  }

  if (loading) {
    return (
      <Card variant="outlined">
        <CardContent sx={{ py: 3 }}>
          <Stack direction="row" justifyContent="center">
            <CircularProgress size={26} />
          </Stack>
        </CardContent>
      </Card>
    );
  }

  if (items.length === 0) {
    return null;
  }

  return (
    <Accordion
      disableGutters
      elevation={0}
      sx={{
        borderRadius: { xs: 2, md: 3 },
        border: '1px solid rgba(var(--mui-palette-primary-mainChannel) / 0.12)',
        background:
          'linear-gradient(180deg, rgba(var(--mui-palette-background-paperChannel) / 0.98) 0%, rgba(var(--mui-palette-primary-mainChannel) / 0.025) 100%)',
        '&::before': { display: 'none' },
      }}
    >
      <AccordionSummary
        expandIcon={<ExpandMoreRoundedIcon />}
        sx={{ px: { xs: 2, md: 2.5 }, minHeight: 60 }}
      >
        <Stack spacing={0.25}>
          <Typography variant="subtitle1" fontWeight={800}>
            خرید مکمل پیشنهادی
          </Typography>
          <Typography variant="caption" color="text.secondary">
            پیشنهادهای جانبی را فقط در صورت نیاز باز کنید تا تمرکز صفحه روی خرید اصلی بماند.
          </Typography>
        </Stack>
      </AccordionSummary>
      <AccordionDetails sx={{ px: { xs: 2, md: 2.5 }, pt: 0, pb: { xs: 2, md: 2.5 } }}>
        <Stack spacing={2}>
          <Typography variant="body2" color="text.secondary">
            این کالاها معمولاً همراه همین محصول خرید می‌شوند و می‌توانید یکجا به سبد اضافه کنید.
          </Typography>

          <Stack spacing={1.25}>
            {items.map((item) => (
              <BundleItemRow
                key={item.id}
                item={item}
                selected={selectedIds.includes(item.id)}
                onToggle={toggleItem}
              />
            ))}
          </Stack>

          <Divider />

          <BundleSummary
            selectedCount={selectedItems.length}
            totalFinal={totalFinal}
            totalSavings={totalSavings}
            onAdd={addBundleToCart}
          />
        </Stack>
      </AccordionDetails>
    </Accordion>
  );
}
