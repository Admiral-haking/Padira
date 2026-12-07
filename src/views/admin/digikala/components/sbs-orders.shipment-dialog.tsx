'use client';

import {
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogContent,
  DialogTitle,
  Divider,
  MenuItem,
  Skeleton,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useState } from 'react';
import DialogCloseButton from './dialog-close-button';
import { toman, n } from './insight-helpers';
import {
  SBS_NEXT_STATUS_LABELS,
  type SbsRejectionOption,
  type SbsShipmentDetail,
} from './sbs-orders-types';

import type { useSbsOrdersController } from './sbs-orders.sbs-orders-controller';

type Model = ReturnType<typeof useSbsOrdersController>;

function OptionSelect({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: SbsRejectionOption[];
  value: number | '';
  onChange: (value: number) => void;
}) {
  return (
    <TextField
      size="small"
      select
      label={label}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      sx={{ minWidth: 220 }}
    >
      <MenuItem value="">
        <em>انتخاب کنید</em>
      </MenuItem>
      {options.map((option) => (
        <MenuItem key={`${option.value}`} value={option.value}>
          {option.text || option.value}
        </MenuItem>
      ))}
    </TextField>
  );
}

function Row({ label, value }: { label: string; value?: string | number | null }) {
  if (value == null || value === '') return null;
  return (
    <Stack direction="row" gap={1} sx={{ py: 0.4 }}>
      <Typography variant="caption" color="text.secondary" sx={{ minWidth: 130, flexShrink: 0 }}>
        {label}
      </Typography>
      <Typography variant="body2">{String(value)}</Typography>
    </Stack>
  );
}

function ShipmentDetails({ detail }: { detail: SbsShipmentDetail }) {
  const variants = detail.variants ?? [];
  return (
    <Stack spacing={2}>
      <Stack direction="row" gap={0.75} flexWrap="wrap">
        <Chip size="small" variant="outlined" label={detail.status?.text_fa ?? '—'} />
        {detail.shippingProvider && (
          <Chip size="small" variant="outlined" label={detail.shippingProvider} />
        )}
        {detail.isDelayed && <Chip size="small" color="error" label="تأخیری" />}
        {detail.isCancelled && <Chip size="small" color="default" label="لغوشده" />}
        {detail.isOrderLocked && <Chip size="small" color="warning" label="قفل‌شده" />}
      </Stack>

      <Stack divider={<Divider />}>
        <Row label="سفارش" value={detail.orderId} />
        <Row label="تاریخ سفارش" value={detail.orderDate} />
        <Row label="مهلت تحویل" value={detail.promiseDate ?? detail.postPromiseDate} />
        <Row label="کد رهگیری" value={detail.trackingCode} />
        <Row label="وضعیت رهگیری" value={detail.trackingCodeStatus} />
        <Row label="مشتری" value={detail.customer_name} />
        <Row label="نشانی" value={detail.customer_address} />
        <Row label="کد پستی" value={detail.customer_postal_code} />
        <Row label="تلفن مشتری" value={detail.customer_phone_number} />
        <Row
          label="ماهیت ارسال"
          value={detail.shippingNature?.text ?? detail.shippingNature?.title}
        />
        <Row
          label="هزینهٔ ارسال"
          value={detail.shippingCost != null ? `${toman(detail.shippingCost)} ت` : undefined}
        />
        <Row label="تعداد اقلام" value={n(detail.itemCount ?? 0)} />
      </Stack>

      {variants.length > 0 && (
        <Box>
          <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 0.5 }}>
            اقلام
          </Typography>
          <Stack divider={<Divider />}>
            {variants.map((variant, index) => (
              <Row
                key={`${variant.orderItemId ?? index}`}
                label={`#${variant.orderItemId ?? index + 1}`}
                value={`${variant.title ?? ''} × ${n(variant.count ?? 0)}${
                  variant.price ? ` — ${toman(variant.price)} ت` : ''
                }${variant.cancellation_reason ? ` — لغو: ${variant.cancellation_reason}` : ''}`}
              />
            ))}
          </Stack>
        </Box>
      )}
      {variants.length > 0 && (
        <Box>
          <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 0.5 }}>
            اقلام
          </Typography>
          <Stack divider={<Divider />}>
            {variants.map((variant, index) => (
              <Row
                key={`${variant.orderItemId ?? index}`}
                label={`#${variant.orderItemId ?? index + 1}`}
                value={`${variant.title ?? ''} × ${n(variant.count ?? 0)}${
                  variant.price ? ` — ${toman(variant.price)} ت` : ''
                }${variant.cancellation_reason ? ` — لغو: ${variant.cancellation_reason}` : ''}`}
              />
            ))}
          </Stack>
        </Box>
      )}
    </Stack>
  );
}

function ShipmentActions({ model, detail }: { model: Model; detail: SbsShipmentDetail }) {
  const [nextStatus, setNextStatus] = useState('');
  const [verification, setVerification] = useState('');
  const [trackingCodes, setTrackingCodes] = useState('');
  const [cancelReason, setCancelReason] = useState<number | ''>('');
  const [itemId, setItemId] = useState<number | ''>('');
  const [itemReason, setItemReason] = useState<number | ''>('');
  const [failedReason, setFailedReason] = useState<number | ''>('');
  const [failedScope, setFailedScope] = useState<number | ''>('');

  const variants = detail.variants ?? [];
  const selectedVariant = variants.find((variant) => variant.orderItemId === itemId);
  const needsCode = Boolean(detail.verificationCode);

  return (
    <Stack spacing={2}>
      <Divider />
      <Typography variant="subtitle2" fontWeight={700}>
        عملیات
      </Typography>

      <Stack direction={{ xs: 'column', md: 'row' }} gap={1} flexWrap="wrap" alignItems="center">
        <TextField
          size="small"
          select
          label="وضعیت بعدی"
          value={nextStatus || detail.nextStatus || ''}
          onChange={(e) => setNextStatus(e.target.value)}
          sx={{ minWidth: 200 }}
        >
          {Object.entries(SBS_NEXT_STATUS_LABELS).map(([value, label]) => (
            <MenuItem key={value} value={value}>
              {label}
            </MenuItem>
          ))}
        </TextField>
        {needsCode && (
          <TextField
            size="small"
            label="کد تأیید مشتری"
            value={verification}
            onChange={(e) => setVerification(e.target.value)}
            sx={{ minWidth: 160 }}
          />
        )}
        <Button
          variant="contained"
          size="small"
          disabled={model.busy || (!nextStatus && !detail.nextStatus)}
          onClick={() => model.updateStatus(nextStatus || detail.nextStatus || '', verification)}
        >
          تغییر وضعیت
        </Button>
      </Stack>

      <Stack direction={{ xs: 'column', md: 'row' }} gap={1} flexWrap="wrap" alignItems="center">
        <TextField
          size="small"
          label="کدهای رهگیری (با ویرگول)"
          value={trackingCodes}
          onChange={(e) => setTrackingCodes(e.target.value)}
          placeholder={detail.trackingCode ?? '1234567890'}
          sx={{ minWidth: 240 }}
        />
        <Button
          size="small"
          variant="outlined"
          disabled={model.busy}
          onClick={() => {
            const codes = trackingCodes.trim()
              ? trackingCodes
                  .split(',')
                  .map((code) => code.trim())
                  .filter(Boolean)
              : detail.trackingCode
                ? [detail.trackingCode]
                : [];
            if (!codes.length) return;
            model.fullDelivered(codes);
          }}
        >
          تحویل کامل
        </Button>
      </Stack>

      {(detail.shipmentRejectionOptions ?? []).length > 0 && (
        <Stack direction={{ xs: 'column', md: 'row' }} gap={1} alignItems="center">
          <OptionSelect
            label="دلیل لغو مرسوله"
            options={detail.shipmentRejectionOptions ?? []}
            value={cancelReason}
            onChange={setCancelReason}
          />
          <Button
            size="small"
            color="error"
            variant="outlined"
            disabled={model.busy || cancelReason === ''}
            onClick={() => cancelReason !== '' && model.cancelShipment(Number(cancelReason))}
          >
            لغو مرسوله
          </Button>
        </Stack>
      )}

      {variants.length > 0 && (
        <Stack direction={{ xs: 'column', md: 'row' }} gap={1} alignItems="center" flexWrap="wrap">
          <TextField
            size="small"
            select
            label="لغو یک قلم"
            value={itemId}
            onChange={(e) => {
              setItemId(Number(e.target.value));
              setItemReason('');
            }}
            sx={{ minWidth: 220 }}
          >
            <MenuItem value="">
              <em>انتخاب قلم</em>
            </MenuItem>
            {variants.map((variant, index) => (
              <MenuItem key={`${variant.orderItemId ?? index}`} value={variant.orderItemId ?? ''}>
                {variant.title ?? `قلم ${index + 1}`}
              </MenuItem>
            ))}
          </TextField>
          <OptionSelect
            label="دلیل"
            options={
              selectedVariant?.cancellation_reasons_option ?? detail.itemRejectionOptions ?? []
            }
            value={itemReason}
            onChange={setItemReason}
          />
          <Button
            size="small"
            color="error"
            variant="outlined"
            disabled={model.busy || itemId === '' || itemReason === ''}
            onClick={() =>
              itemId !== '' &&
              itemReason !== '' &&
              model.cancelItem(
                Number(itemId),
                Number(itemReason),
                Number(selectedVariant?.count ?? 1),
              )
            }
          >
            لغو قلم
          </Button>
        </Stack>
      )}

      {detail.isFailedDeliveryButtonActive && (
        <Stack direction={{ xs: 'column', md: 'row' }} gap={1} alignItems="center" flexWrap="wrap">
          <OptionSelect
            label="دلیل عدم تحویل"
            options={detail.failedShipmentOptions ?? []}
            value={failedReason}
            onChange={setFailedReason}
          />
          <TextField
            size="small"
            select
            label="بازهٔ زمانی جدید"
            value={failedScope}
            onChange={(e) => setFailedScope(Number(e.target.value))}
            sx={{ minWidth: 200 }}
          >
            <MenuItem value="">
              <em>انتخاب بازه</em>
            </MenuItem>
            {model.timeScopes.map((scope) => (
              <MenuItem key={`${scope.id}`} value={scope.id ?? ''}>
                {scope.text ?? scope.id}
              </MenuItem>
            ))}
          </TextField>
          <Button
            size="small"
            variant="outlined"
            disabled={model.busy || failedReason === '' || failedScope === ''}
            onClick={() =>
              failedReason !== '' &&
              failedScope !== '' &&
              model.failedDelivery(Number(failedReason), Number(failedScope))
            }
          >
            ثبت عدم تحویل
          </Button>
        </Stack>
      )}
    </Stack>
  );
}

/** `GET /ship-by-seller-orders/{shipment_id}` and every documented SBS action. */
export default function SbsShipmentDialog({ model }: { model: Model }) {
  const detail = model.detail;

  const open = model.detail !== null || model.detailLoading;
  function close() {
    model.setDetail(null);
  }

  return (
    <Dialog open={open} onClose={close} maxWidth="md" fullWidth>
      <DialogTitle sx={{ position: 'relative', pr: 6 }}>
        مرسولهٔ SBS {detail?.shipmentId ? `#${detail.shipmentId}` : ''}
        <DialogCloseButton onClose={close} disabled={model.busy} />
      </DialogTitle>
      <DialogContent dividers>
        {model.detailLoading && (
          <Stack alignItems="center" sx={{ py: 4 }}>
            <CircularProgress size={24} />
          </Stack>
        )}
        {detail && !model.detailLoading && (
          <Stack spacing={2}>
            <ShipmentDetails detail={detail} />

            <ShipmentActions key={detail.shipmentId} model={model} detail={detail} />
          </Stack>
        )}
      </DialogContent>
    </Dialog>
  );
}
