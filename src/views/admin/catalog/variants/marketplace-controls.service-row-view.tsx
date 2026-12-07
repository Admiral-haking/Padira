'use client';
import { useState } from 'react';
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

import type { useServiceRowController } from './marketplace-controls.service-row-controller';

type Model = ReturnType<typeof useServiceRowController>;

export function renderServiceRow(model: Model) {
  const {
    service,
    label,
    icon,
    color,
    vendorId,
    barcode,
    dgkVariantId,
    price,
    quantity,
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
  } = model;
  // warning | error | success — the brand tone of this panel
  const numericInputProps = {
    inputMode: 'numeric' as const,
    dir: 'ltr',
    style: { direction: 'ltr' as const, textAlign: 'left' as const },
  };
  const discountBasePrice = parseLocalizedNumber(priceVal, savedPrice) || savedPrice || 0;
  const formatPlainNumber = (value: unknown) => {
    const parsed = parseLocalizedNumber(value, NaN);
    return Number.isFinite(parsed) ? Math.max(0, Math.floor(parsed)).toLocaleString('en-US') : '';
  };
  const parseFormNumber = (value: unknown, fallback = 0) =>
    Math.max(0, Math.floor(parseLocalizedNumber(value, fallback) || 0));

  function applyDiscountPercentInput(value: string) {
    setDiscountPercentVal(value);
    const percent = parseLocalizedNumber(value, NaN);
    if (Number.isFinite(percent) && percent > 0 && percent < 100 && discountBasePrice > 0) {
      setDiscountVal(String(Math.max(0, Math.floor((discountBasePrice * (100 - percent)) / 100))));
    }
  }

  function applyDiscountPriceInput(value: string) {
    setDiscountVal(value);
    const discountPrice = parseLocalizedNumber(value, NaN);
    if (
      Number.isFinite(discountPrice) &&
      discountPrice > 0 &&
      discountBasePrice > 0 &&
      discountPrice < discountBasePrice
    ) {
      const percent = Math.round((1 - discountPrice / discountBasePrice) * 100);
      setDiscountPercentVal(String(percent));
    }
  }

  return (
    <Paper
      variant="outlined"
      sx={{
        position: 'relative',
        p: { xs: 1.5, md: 2 },
        borderRadius: 1,
        borderColor: `rgba(var(--mui-palette-${accent}-mainChannel) / 0.35)`,
        background: `linear-gradient(160deg, rgba(var(--mui-palette-${accent}-mainChannel) / 0.06) 0%, rgba(var(--mui-palette-background-paperChannel) / 0.9) 60%)`,
        opacity: supportsActive && !active ? 0.72 : 1,
        transition: 'opacity .2s',
        minWidth: 0,
      }}
    >
      {busy && (
        <LinearProgress
          color={accent}
          sx={{
            position: 'absolute',
            insetInline: 0,
            top: 0,
            height: 3,
            borderTopLeftRadius: 10,
            borderTopRightRadius: 10,
          }}
        />
      )}

      {/* ── Header: brand + branch + live saved values + active ── */}
      <Stack direction="row" alignItems="center" gap={1.25} flexWrap="wrap">
        <Box
          sx={{
            width: 36,
            height: 36,
            borderRadius: 1.5,
            display: 'grid',
            placeItems: 'center',
            flexShrink: 0,
            bgcolor: `rgba(var(--mui-palette-${accent}-mainChannel) / 0.12)`,
          }}
        >
          <Box
            component={Image}
            src={icon}
            width={22}
            height={22}
            alt={label}
            style={{ borderRadius: 4 }}
          />
        </Box>
        <Stack sx={{ minWidth: 120, flex: '1 1 160px' }}>
          <Typography variant="body2" fontWeight={800}>
            {label}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            شعبه {vendorId}
          </Typography>
        </Stack>

        <Stack
          direction="row"
          gap={0.75}
          alignItems="center"
          flexWrap="wrap"
          sx={{
            justifyContent: { xs: 'flex-start', md: 'flex-end' },
            flex: '1 1 260px',
            minWidth: 0,
            '& .MuiChip-root': { maxWidth: '100%' },
            '& .MuiChip-label': { whiteSpace: 'normal' },
          }}
        >
          <Chip size="small" variant="outlined" color="primary" label={`${fa(savedPrice)} تومان`} />
          <Chip
            size="small"
            color={savedStock > 0 ? 'success' : 'default'}
            label={`${fa(savedStock)} عدد`}
          />
          {service === 'dgk' && discountVal && parseLocalizedNumber(discountVal, 0) > 0 && (
            <Chip
              size="small"
              color="secondary"
              label={`تخفیف ${fa(parseLocalizedNumber(discountVal, 0))} ت${discountPercentVal ? ` (${fa(parseLocalizedNumber(discountPercentVal, 0))}٪)` : ''}`}
            />
          )}
          {supportsActive && (
            <Chip
              size="small"
              color={active ? 'success' : 'default'}
              variant={active ? 'filled' : 'outlined'}
              label={active ? 'فعال' : 'غیرفعال'}
            />
          )}
        </Stack>
      </Stack>

      <Divider
        sx={{ my: 1.5, borderColor: `rgba(var(--mui-palette-${accent}-mainChannel) / 0.2)` }}
      />

      {/* ── Editable controls ── */}
      <Typography
        variant="caption"
        color="text.secondary"
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 0.75,
          mb: 0.75,
          px: 1,
          py: 0.5,
          borderRadius: 0.75,
          backgroundColor: `rgba(var(--mui-palette-${accent}-mainChannel) / 0.08)`,
          borderInlineStart: 3,
          borderColor: `var(--mui-palette-${accent}-main)`,
          fontWeight: 800,
        }}
      >
        اطلاعات پایهٔ پلتفرم
      </Typography>
      <Stack
        sx={{
          display: 'grid',
          gridTemplateColumns: {
            xs: '1fr',
            sm: 'repeat(2, minmax(240px, 1fr))',
            xl: 'repeat(3, minmax(240px, 1fr))',
          },
          gap: 1,
          alignItems: 'end',
        }}
      >
        <Stack
          direction={{ xs: 'column', md: 'row' }}
          gap={0.75}
          alignItems={{ md: 'flex-end' }}
          sx={{ minWidth: 0 }}
        >
          <Tooltip title="قیمت اصلی / خط‌خوردهٔ این مارکت‌پلیس (قبل از تخفیف)">
            <TextField
              size="small"
              label="قیمت اصلی (تومان)"
              value={priceVal}
              inputProps={numericInputProps}
              onChange={(e) => setPriceVal(e.target.value)}
              onBlur={() => setPriceVal(formatPlainNumber(priceVal))}
              disabled={busy}
              sx={{ width: { xs: '100%', md: 180 }, minWidth: 0 }}
            />
          </Tooltip>
          <Button
            size="small"
            variant="contained"
            color={accent}
            disableElevation
            disabled={busy}
            onClick={() => send({ price: parseFormNumber(priceVal) })}
            sx={{ minHeight: 36, px: 1, whiteSpace: 'nowrap', flexShrink: 0, fontSize: 12 }}
          >
            ذخیره قیمت پلتفرم
          </Button>
        </Stack>

        <Stack
          direction={{ xs: 'column', md: 'row' }}
          gap={0.75}
          alignItems={{ md: 'flex-end' }}
          sx={{ minWidth: 0 }}
        >
          <TextField
            size="small"
            label="موجودی"
            value={stockVal}
            inputProps={{ ...numericInputProps, min: 0, step: 1 }}
            helperText={
              stockLimitMax !== undefined
                ? `سقف موجودی: ${stockLimitMax.toLocaleString('fa-IR')}`
                : undefined
            }
            onChange={(e) => setStockVal(e.target.value)}
            onBlur={() => setStockVal(formatPlainNumber(stockVal))}
            disabled={busy}
            sx={{ width: { xs: '100%', md: 128 }, minWidth: 0 }}
          />
          <Button
            size="small"
            variant="contained"
            color={accent}
            disableElevation
            disabled={busy}
            onClick={() => send({ stock: parseFormNumber(stockVal) })}
            sx={{ minHeight: 36, px: 1, whiteSpace: 'nowrap', flexShrink: 0, fontSize: 12 }}
          >
            ذخیره موجودی
          </Button>
        </Stack>

        {supportsActive && (
          <FormControlLabel
            sx={{
              m: 0,
              alignSelf: { xs: 'stretch', lg: 'center' },
              justifyContent: { xs: 'space-between', lg: 'flex-start' },
            }}
            control={
              <Switch
                size="small"
                checked={active}
                disabled={busy}
                onChange={(_, checked) => toggleActive(checked)}
              />
            }
            label={
              <Typography variant="caption" color="text.secondary">
                {active ? 'فعال' : 'غیرفعال'}
              </Typography>
            }
          />
        )}
      </Stack>

      {supportsDiscount && (
        <Stack
          sx={{
            mt: 1.25,
            pt: 1.25,
            borderTop: 1,
            borderColor: 'divider',
            display: 'grid',
            gridTemplateColumns: {
              xs: '1fr',
              sm: 'repeat(2, minmax(0, 1fr))',
              lg: 'repeat(2, minmax(220px, 1fr))',
              xl: 'repeat(5, minmax(180px, 1fr))',
            },
            gap: 0.75,
            alignItems: 'end',
          }}
        >
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{
              gridColumn: '1 / -1',
              px: 1,
              py: 0.5,
              borderRadius: 0.75,
              backgroundColor: `rgba(var(--mui-palette-${accent}-mainChannel) / 0.08)`,
              borderInlineStart: 3,
              borderColor: `var(--mui-palette-${accent}-main)`,
              fontWeight: 800,
            }}
          >
            تخفیف و زمان‌بندی
          </Typography>
          <Tooltip title="قیمت فروش با تخفیف (کمتر از قیمت اصلی)">
            <TextField
              size="small"
              label="قیمت با تخفیف (تومان)"
              value={discountVal}
              inputProps={numericInputProps}
              onChange={(e) => applyDiscountPriceInput(e.target.value)}
              onBlur={() => setDiscountVal(formatPlainNumber(discountVal))}
              disabled={busy}
              sx={{ width: '100%' }}
              helperText={
                discountBasePrice > 0
                  ? `قیمت اصلی: ${discountBasePrice.toLocaleString('fa-IR')} تومان`
                  : undefined
              }
            />
          </Tooltip>
          <Tooltip title="درصد تخفیف؛ اگر قیمت با تخفیف خالی باشد، از روی قیمت اصلی محاسبه می‌شود">
            <TextField
              size="small"
              label="درصد تخفیف"
              value={discountPercentVal}
              inputProps={{
                inputMode: 'decimal',
                min: 1,
                max: 99,
                dir: 'ltr',
                style: { direction: 'ltr', textAlign: 'left' },
              }}
              onChange={(e) => applyDiscountPercentInput(e.target.value)}
              onBlur={() => {
                const percent = parseLocalizedNumber(discountPercentVal, NaN);
                setDiscountPercentVal(
                  Number.isFinite(percent) ? String(Math.max(0, Math.min(99, percent))) : '',
                );
              }}
              disabled={busy}
              sx={{ width: '100%' }}
              helperText="با وارد کردن درصد، قیمت پر می‌شود"
            />
          </Tooltip>
          {supportsDiscountTime && (
            <>
              <JalaliDateField
                size="small"
                label="شروع"
                withTime
                value={startVal}
                onChange={setStartVal}
                disabled={busy}
                sx={{ width: '100%', maxWidth: { lg: 210 } }}
              />
              <JalaliDateField
                size="small"
                label="پایان"
                withTime
                value={endVal}
                onChange={setEndVal}
                disabled={busy}
                sx={{ width: '100%', maxWidth: { lg: 210 } }}
              />
            </>
          )}
          <Button
            size="small"
            variant="outlined"
            color="warning"
            disabled={busy}
            sx={{
              minHeight: 36,
              px: 1,
              whiteSpace: 'nowrap',
              width: { xs: '100%', xl: 'auto' },
              fontSize: 12,
            }}
            onClick={() => {
              const discountPrice = discountVal.trim()
                ? parseLocalizedNumber(discountVal, NaN)
                : undefined;
              const discountPercent = discountPercentVal.trim()
                ? parseLocalizedNumber(discountPercentVal, NaN)
                : undefined;
              if (discountPrice !== undefined && !Number.isFinite(discountPrice)) {
                toast.error('قیمت تخفیف معتبر نیست');
                return;
              }
              if (discountPercent !== undefined && !Number.isFinite(discountPercent)) {
                toast.error('درصد تخفیف معتبر نیست');
                return;
              }
              if (discountPrice === undefined && discountPercent === undefined) {
                toast.error('قیمت یا درصد تخفیف را وارد کنید');
                return;
              }
              send({
                basePrice: discountBasePrice,
                discountPrice,
                discountPercent,
                discountStart: startVal || undefined,
                discountEnd: endVal || undefined,
              });
            }}
          >
            ذخیره تخفیف
          </Button>
        </Stack>
      )}
    </Paper>
  );
}
