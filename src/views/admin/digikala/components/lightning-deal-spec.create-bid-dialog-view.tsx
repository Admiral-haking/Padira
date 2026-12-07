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

import type { useCreateBidDialogController } from './lightning-deal-spec.create-bid-dialog-controller';

type Model = ReturnType<typeof useCreateBidDialogController>;

export function renderCreateBidDialog(model: Model) {
  const {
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
  } = model;
  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ position: 'relative', pr: 6 }}>
        ثبت پیشنهاد معامله برق‌آسا
        <DialogCloseButton onClose={onClose} />
      </DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2}>
          {/* Product selection */}
          <Box>
            <Typography variant="caption" color="text.secondary" sx={{ mb: 1, display: 'block' }}>
              انتخاب محصول
            </Typography>
            {loadingProducts ? (
              <Stack spacing={1}>
                {Array.from({ length: 3 }).map((_, i) => (
                  <Skeleton key={i} height={52} />
                ))}
              </Stack>
            ) : products.length === 0 ? (
              <Typography variant="body2" color="text.secondary">
                محصول واجد شرایطی یافت نشد
              </Typography>
            ) : (
              <Stack spacing={0.5} sx={{ maxHeight: 200, overflowY: 'auto' }}>
                {products.map((p) => {
                  const pid = p.product_id ?? p.id;
                  const isSelected =
                    selectedProduct && (selectedProduct.product_id ?? selectedProduct.id) === pid;
                  return (
                    <Stack
                      key={pid}
                      direction="row"
                      alignItems="center"
                      gap={1.5}
                      onClick={() => handleSelectProduct(p)}
                      sx={{
                        p: 1,
                        borderRadius: 1,
                        border: 1,
                        cursor: 'pointer',
                        borderColor: isSelected ? 'primary.main' : 'divider',
                        bgcolor: isSelected ? 'primary.50' : 'transparent',
                      }}
                    >
                      {(p.image ?? p.product_image) && (
                        <Box
                          component="img"
                          src={p.image ?? p.product_image}
                          width={36}
                          height={36}
                          sx={{ borderRadius: 0.5, flexShrink: 0 }}
                        />
                      )}
                      <Typography variant="body2">{p.product_title ?? p.title}</Typography>
                    </Stack>
                  );
                })}
              </Stack>
            )}
          </Box>

          {/* Variant selection */}
          {selectedProduct && (
            <Box>
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ mb: 0.5, display: 'block' }}
              >
                واریانت
              </Typography>
              {loadingVariants ? (
                <CircularProgress size={20} />
              ) : (
                <Select
                  size="small"
                  fullWidth
                  value={selectedVariantId}
                  onChange={(e) => setSelectedVariantId(Number(e.target.value))}
                  displayEmpty
                >
                  <MenuItem value="" disabled>
                    واریانت را انتخاب کنید
                  </MenuItem>
                  {variants.map((v) => {
                    const vid = v.variant_id ?? v.id ?? 0;
                    return (
                      <MenuItem key={vid} value={vid}>
                        {v.title ?? `واریانت #${vid}`}
                        {v.selling_price ? ` · ${toman(v.selling_price)} تومان` : ''}
                        {v.min_discount_percent ? ` (min ${v.min_discount_percent}%)` : ''}
                      </MenuItem>
                    );
                  })}
                </Select>
              )}
            </Box>
          )}

          {/* Discount */}
          {selectedVariantId && (
            <Box>
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ mb: 0.5, display: 'block' }}
              >
                درصد تخفیف
                {selectedVariant?.min_discount_percent
                  ? ` (حداقل ${selectedVariant.min_discount_percent}%)`
                  : ''}
                {selectedVariant?.max_discount_percent
                  ? ` (حداکثر ${selectedVariant.max_discount_percent}%)`
                  : ''}
              </Typography>
              <TextField
                size="small"
                type="number"
                value={discountPct}
                onChange={(e) => setDiscountPct(Math.max(1, Math.min(90, Number(e.target.value))))}
                slotProps={{
                  htmlInput: {
                    min: selectedVariant?.min_discount_percent ?? 1,
                    max: selectedVariant?.max_discount_percent ?? 90,
                    step: 1,
                  },
                }}
                sx={{ width: 120 }}
              />
            </Box>
          )}

          {/* Promotion slot + quantity + bid strategy */}
          {selectedVariantId && (
            <Box>
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ mb: 0.5, display: 'block' }}
              >
                بازه معامله (پروموشن)
              </Typography>
              <Select
                size="small"
                fullWidth
                value={selectedPromotionId}
                onChange={(e) => setSelectedPromotionId(Number(e.target.value))}
                displayEmpty
              >
                <MenuItem value="" disabled>
                  بازه معامله را انتخاب کنید
                </MenuItem>
                {promotions.map((p) => (
                  <MenuItem key={p.promotionId} value={p.promotionId}>
                    {p.label}
                  </MenuItem>
                ))}
              </Select>
              {promotions.length === 0 && (
                <Typography variant="caption" color="text.secondary">
                  برای این محصول بازه معامله‌ای ثبت نشده است.
                </Typography>
              )}
            </Box>
          )}

          {selectedVariantId && (
            <Stack direction="row" gap={1.5}>
              <TextField
                size="small"
                type="number"
                label="تعداد کالا"
                value={quantity}
                onChange={(e) => setQuantity(Math.max(1, Number(e.target.value)))}
                slotProps={{ htmlInput: { min: 1, step: 1 } }}
                sx={{ width: 110 }}
              />
              <TextField
                size="small"
                type="number"
                label="درصد افزایش خودکار"
                value={autoRaise}
                onChange={(e) => setAutoRaise(Math.max(0, Number(e.target.value)))}
                slotProps={{ htmlInput: { min: 0, step: 1 } }}
                sx={{ width: 150 }}
              />
              <Select
                size="small"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as 'wallet' | 'credit')}
                sx={{ width: 140 }}
              >
                <MenuItem value="wallet">کیف پول</MenuItem>
                <MenuItem value="credit">اعتبار</MenuItem>
              </Select>
            </Stack>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={submitting}>
          بازگشت
        </Button>
        <Button
          variant="contained"
          disabled={!selectedVariantId || !selectedPromotionId || submitting}
          onClick={handleSubmit}
          startIcon={
            submitting ? <CircularProgress size={14} color="inherit" /> : <BoltRoundedIcon />
          }
        >
          ثبت پیشنهاد
        </Button>
      </DialogActions>
    </Dialog>
  );
}
