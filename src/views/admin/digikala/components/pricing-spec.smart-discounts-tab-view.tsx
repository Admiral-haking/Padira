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
import { PageJumper } from '@/components/search/pagination';
import type { SmartDiscountVariant, EligibleVariant, PriceSuggestion } from './pricing-spec-types';
import { toman, callProxy } from './pricing-spec-helpers';
import { CreateSmartDiscountDialog, PriceSuggestionTab } from './pricing-spec';

import type { useSmartDiscountsTabController } from './pricing-spec.smart-discounts-tab-controller';

type Model = ReturnType<typeof useSmartDiscountsTabController>;

function dgkDate(value?: string) {
  if (!value) return 'ثبت نشده';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString('fa-IR');
}

export function renderSmartDiscountsTab(model: Model) {
  const {
    vendorId,
    items,
    setItems,
    loading,
    setLoading,
    error,
    setError,
    page,
    setPage,
    totalPages,
    setTotalPages,
    createOpen,
    setCreateOpen,
    deleting,
    setDeleting,
    abortRef,
    load,
    handleDelete,
  } = model;
  return (
    <Box>
      {loading && <LinearProgress sx={{ mb: 1 }} />}
      <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 2 }}>
        <Typography variant="subtitle2" color="text.secondary">
          {items.length} تخفیف هوشمند فعال
        </Typography>
        <Stack direction="row" gap={1}>
          <RefreshButton disabled={loading} onClick={load} />
          <Button
            size="small"
            variant="contained"
            startIcon={<AddRoundedIcon />}
            onClick={() => setCreateOpen(true)}
          >
            تخفیف جدید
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
        {loading && items.length === 0
          ? Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} height={64} sx={{ borderRadius: 2 }} />
            ))
          : items.map((v) => {
              const vid = v.variant_id ?? v.id ?? 0;
              return (
                <Stack
                  key={vid}
                  direction="row"
                  alignItems="center"
                  gap={1.5}
                  sx={{ p: 1.5, border: 1, borderColor: 'divider', borderRadius: 2 }}
                >
                  {v.product_image && (
                    <Box
                      component="img"
                      src={v.product_image}
                      width={44}
                      height={44}
                      sx={{ borderRadius: 0.5, flexShrink: 0 }}
                    />
                  )}
                  <Stack flex={1} spacing={0.3}>
                    <Typography variant="body2" fontWeight={600}>
                      {v.product_title ?? v.title}
                    </Typography>
                    <Stack direction="row" gap={1} flexWrap="wrap">
                      {v.selling_price && (
                        <Typography variant="caption" color="text.secondary">
                          {toman(v.selling_price)} تومان
                        </Typography>
                      )}
                      {(v.smart_discount_percent ?? v.discount_percent) && (
                        <Chip
                          size="small"
                          label={`${v.smart_discount_percent ?? v.discount_percent}% تخفیف هوشمند`}
                          color="secondary"
                        />
                      )}
                      {v.status && (
                        <Chip
                          size="small"
                          label={
                            (
                              {
                                active: 'فعال',
                                approved: 'تایید شده',
                                pending: 'در انتظار تایید',
                                ended: 'پایان یافته',
                                rejected: 'رد شده',
                              } as Record<string, string>
                            )[v.status] ?? v.status
                          }
                          variant="outlined"
                        />
                      )}
                    </Stack>
                    <Stack direction="row" gap={1.5} flexWrap="wrap">
                      <Typography variant="caption">
                        قیمت تخفیفی: {toman(v.promotion_price ?? 0)} تومان
                      </Typography>
                      <Typography variant="caption">
                        حداکثر مجاز: {toman(v.max_allowable_price ?? 0)} تومان
                      </Typography>
                      <Typography variant="caption">
                        تعداد: {v.limit || 'ثبت نشده'} / سبد: {v.order_limit || 'ثبت نشده'}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {dgkDate(v.started_at)} تا {dgkDate(v.end_at)}
                      </Typography>
                    </Stack>
                  </Stack>
                  <Tooltip title="حذف تخفیف هوشمند">
                    <span>
                      <IconButton
                        size="small"
                        color="error"
                        disabled={deleting === vid}
                        onClick={() => handleDelete(vid)}
                      >
                        {deleting === vid ? (
                          <CircularProgress size={16} />
                        ) : (
                          <DeleteRoundedIcon fontSize="small" />
                        )}
                      </IconButton>
                    </span>
                  </Tooltip>
                </Stack>
              );
            })}
        {!loading && items.length === 0 && !error && (
          <Stack alignItems="center" spacing={1} sx={{ py: 6 }}>
            <Typography variant="subtitle2" color="text.secondary">
              تخفیف هوشمند فعالی یافت نشد
            </Typography>
            <Button
              variant="outlined"
              onClick={() => setCreateOpen(true)}
              startIcon={<AddRoundedIcon />}
            >
              ایجاد تخفیف هوشمند
            </Button>
          </Stack>
        )}
      </Stack>

      {totalPages > 1 && (
        <Stack alignItems="center" sx={{ mt: 3 }}>
          <Pagination page={page} count={totalPages} onChange={(_, n) => setPage(n)} />
          <PageJumper pages={totalPages} onJump={setPage} />
        </Stack>
      )}

      <CreateSmartDiscountDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        vendorId={vendorId}
        onCreated={load}
      />
    </Box>
  );
}
