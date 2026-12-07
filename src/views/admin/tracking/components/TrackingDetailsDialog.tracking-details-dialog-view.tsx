'use client';
import { useState } from 'react';
import { Avatar, Box, Button, Chip, MenuItem, Stack, TextField, Typography } from '@mui/material';
import Link from 'next/link';
import { BSL_TRANSPORT_LABELS, BSL_TRANSPORTS } from '@/basalaam/constants/route';
import Orderly from '@/components/orderly';
import { TrackingListResponse } from '../type';
import { splitCustomerName } from '../tracking-helpers';

import type { useTrackingDetailsDialogController } from './TrackingDetailsDialog.tracking-details-dialog-controller';

type Model = ReturnType<typeof useTrackingDetailsDialogController>;

export function renderTrackingDetailsDialog(model: Model) {
  const {
    item,
    onCopy,
    onBasalaamAction,
    onWebsiteAction,
    trackingCode,
    setTrackingCode,
    shippingServiceId,
    setShippingServiceId,
    websiteStatus,
    setWebsiteStatus,
    websiteProgress,
    setWebsiteProgress,
    websiteTrackingCode,
    setWebsiteTrackingCode,
    customerName,
    setCustomerName,
    customerPhone,
    setCustomerPhone,
    customerPostalCode,
    setCustomerPostalCode,
    customerAddress,
    setCustomerAddress,
    customerCity,
    setCustomerCity,
    customerState,
    setCustomerState,
    transportOptions,
    customerFirstName,
    customerLastName,
  } = model;
  return (
    <Orderly
      buttonProps={{
        children: `جزئیات (${item.items.length})`,
      }}
      title={`جزئیات ${item.orderId}`}
      dialogProps={{
        maxWidth: 'md',
      }}
    >
      <Stack gap={2}>
        <Stack direction="row" gap={1} flexWrap="wrap">
          <Chip label={`گیرنده: ${item.customerName || '-'}`} />
          <Chip label={`موبایل: ${item.customerPhone || '-'}`} />
          <Chip label={`کد پستی: ${item.customerPostalCode || '-'}`} />
          <Chip
            label={`مقصد: ${[item.customerState, item.customerCity].filter(Boolean).join('، ') || '-'}`}
          />
        </Stack>
        <Typography variant="body2" color="text.secondary">
          {item.customerAddress || '-'}
        </Typography>
        <Button variant="outlined" onClick={onCopy}>
          کپی متن ارسال
        </Button>

        {item.serviceId === 'basalaam' && (
          <Stack gap={1} sx={{ p: 2, border: 1, borderColor: 'divider', borderRadius: 1 }}>
            <Typography variant="subtitle2">عملیات باسلام</Typography>
            <Stack direction={{ xs: 'column', sm: 'row' }} gap={1}>
              <Button
                variant="contained"
                color="success"
                onClick={() => onBasalaamAction(item, 'basalaam-accept')}
              >
                تایید سفارش
              </Button>
              <TextField
                select
                label="روش ارسال"
                value={shippingServiceId}
                onChange={(event) => setShippingServiceId(event.target.value)}
                size="small"
                sx={{ minWidth: 160 }}
              >
                {transportOptions.map((transport) => (
                  <MenuItem key={transport} value={`${transport}`}>
                    {BSL_TRANSPORT_LABELS[transport]}
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                label="کد رهگیری"
                value={trackingCode}
                onChange={(event) => setTrackingCode(event.target.value)}
                size="small"
              />
              <Button
                variant="contained"
                onClick={() =>
                  onBasalaamAction(item, 'basalaam-send', trackingCode, shippingServiceId)
                }
              >
                ثبت ارسال
              </Button>
            </Stack>
          </Stack>
        )}

        {item.serviceId === 'website' && (
          <Stack gap={1.5} sx={{ p: 2, border: 1, borderColor: 'divider', borderRadius: 1 }}>
            <Typography variant="subtitle2">ویرایش سفارش وب‌سایت</Typography>
            <Stack direction={{ xs: 'column', sm: 'row' }} gap={1}>
              <TextField
                select
                label="وضعیت سفارش"
                value={websiteStatus}
                onChange={(event) => setWebsiteStatus(event.target.value)}
                size="small"
                sx={{ minWidth: 140 }}
              >
                <MenuItem value="">بدون تغییر</MenuItem>
                <MenuItem value="pending">در انتظار پرداخت</MenuItem>
                <MenuItem value="paid">پرداخت شده</MenuItem>
                <MenuItem value="refunded">مرجوع شده</MenuItem>
                <MenuItem value="canceled">لغو شده</MenuItem>
              </TextField>
              <TextField
                select
                label="مرحله پردازش"
                value={websiteProgress}
                onChange={(event) => setWebsiteProgress(event.target.value)}
                size="small"
                sx={{ minWidth: 150 }}
              >
                <MenuItem value="">بدون تغییر</MenuItem>
                <MenuItem value="in-progress">در حال آماده سازی</MenuItem>
                <MenuItem value="packaged-posted">ارسال شده</MenuItem>
                <MenuItem value="order-finished">تحویل/تکمیل شده</MenuItem>
              </TextField>
              <TextField
                label="کد رهگیری"
                value={websiteTrackingCode}
                onChange={(event) => setWebsiteTrackingCode(event.target.value)}
                size="small"
              />
            </Stack>
            <Stack direction={{ xs: 'column', sm: 'row' }} gap={1}>
              <TextField
                label="نام گیرنده"
                value={customerName}
                onChange={(event) => setCustomerName(event.target.value)}
                size="small"
              />
              <TextField
                label="موبایل"
                value={customerPhone}
                onChange={(event) => setCustomerPhone(event.target.value)}
                size="small"
              />
              <TextField
                label="کد پستی"
                value={customerPostalCode}
                onChange={(event) => setCustomerPostalCode(event.target.value)}
                size="small"
              />
            </Stack>
            <Stack direction={{ xs: 'column', sm: 'row' }} gap={1}>
              <TextField
                label="استان"
                value={customerState}
                onChange={(event) => setCustomerState(event.target.value)}
                size="small"
              />
              <TextField
                label="شهر"
                value={customerCity}
                onChange={(event) => setCustomerCity(event.target.value)}
                size="small"
              />
              <TextField
                label="آدرس"
                value={customerAddress}
                onChange={(event) => setCustomerAddress(event.target.value)}
                size="small"
                fullWidth
              />
            </Stack>
            <Button
              variant="contained"
              onClick={() =>
                onWebsiteAction(item, {
                  status: websiteStatus,
                  progress: websiteProgress,
                  trackingCode: websiteTrackingCode,
                  customerFirstName,
                  customerLastName,
                  customerPhone,
                  customerPostalCode,
                  customerAddress,
                  customerCity,
                  customerState,
                })
              }
            >
              ذخیره تغییرات سفارش
            </Button>
          </Stack>
        )}

        {/* کالاها و کدهای پیگیری مرتبط */}
        <Stack gap={0.75}>
          <Typography variant="subtitle2" fontWeight={700}>
            کالاهای سفارش — اتصال کد پیگیری
          </Typography>
          {item.items.map((row, rowIndex) => {
            const hasCode = Boolean(row.trackingCode);
            return (
              <Stack
                key={`${row.serviceVariantId}-${rowIndex}`}
                direction={{ xs: 'column', sm: 'row' }}
                alignItems={{ sm: 'center' }}
                gap={1}
                sx={{
                  p: 1.25,
                  border: 1,
                  borderColor: hasCode ? 'success.light' : 'divider',
                  borderRadius: 1.5,
                  bgcolor: hasCode
                    ? 'rgba(var(--mui-palette-success-mainChannel) / 0.06)'
                    : 'action.hover',
                  transition: 'border-color 0.2s',
                }}
              >
                <Avatar
                  src={row.src}
                  alt={row.title}
                  variant="rounded"
                  sx={{ width: 48, height: 48, flexShrink: 0 }}
                />
                <Stack flex={1} minWidth={0}>
                  <Typography
                    variant="body2"
                    fontWeight={600}
                    component={Link}
                    href={row.url || '#'}
                    target="_blank"
                    sx={{
                      textDecoration: 'none',
                      color: 'text.primary',
                      '&:hover': { color: 'primary.main' },
                    }}
                  >
                    {row.title}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    مقصد:{' '}
                    {[row.state || item.customerState, row.city || item.customerCity]
                      .filter(Boolean)
                      .join(' — ') || '—'}
                  </Typography>
                </Stack>
                <Stack direction="row" alignItems="center" gap={1} flexShrink={0}>
                  <Chip size="small" label={`×${row.quantity}`} variant="outlined" />
                  {hasCode ? (
                    <Chip
                      size="small"
                      color="success"
                      label={row.trackingCode}
                      icon={
                        <Box component="span" sx={{ fontSize: 12 }}>
                          📦
                        </Box>
                      }
                    />
                  ) : (
                    <Chip size="small" color="warning" variant="outlined" label="کد پیگیری ندارد" />
                  )}
                </Stack>
              </Stack>
            );
          })}
        </Stack>
      </Stack>
    </Orderly>
  );
}
