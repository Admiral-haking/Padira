import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Box,
  Chip,
  Grid,
  Paper,
  Stack,
  Typography,
} from '@mui/material';
import ExpandMoreRoundedIcon from '@mui/icons-material/ExpandMoreRounded';

import type { Invoice } from '../orders-types';
import {
  formatDateTime,
  formatPrice,
  getOrderAmountLabel,
  getOrderSettlementLabel,
  getPaymentGatewayLabel,
  getShippingPaymentLabel,
  statusMeta,
} from '../orders-helpers';
import OrderProgress from './OrderProgress';
import OrderLineItems from './OrderLineItems';
import OrderFooter from './OrderFooter';
import { surfaceCardSx } from '@/theme/surface-tokens';

type OrderCardProps = {
  order: Invoice;
  copiedOrderId: string | null;
  onCopyAddress: (order: Invoice) => void;
  onDownloadInvoice: (order: Invoice) => void;
  onReorder: (order: Invoice) => void;
};

export default function OrderCard({
  order,
  copiedOrderId,
  onCopyAddress,
  onDownloadInvoice,
  onReorder,
}: OrderCardProps) {
  const meta = statusMeta[order.status] ?? statusMeta.pending;
  const createdAt = formatDateTime(order.createdAt);
  const shippingLocation = [order.addressSnapshot?.state, order.addressSnapshot?.city]
    .filter(Boolean)
    .join('، ');
  const amountMeta = getOrderAmountLabel(order);
  // The product amount is always paid online (only shipping may be settled on
  // delivery), so the payment gateway is always the relevant value here.
  const paymentInfoLabel = 'پرداخت مبلغ سفارش';
  const paymentInfoValue = getPaymentGatewayLabel(order.paymentMethod);

  return (
    <Paper
      key={order._id || order.number}
      elevation={0}
      sx={{
        ...surfaceCardSx,
        p: { xs: 1.25, md: 1.5 },
        borderColor: `rgba(var(--mui-palette-${meta.palette}-mainChannel) / 0.28)`,
        overflow: 'hidden',
        position: 'relative',
        '&::before': {
          content: '""',
          position: 'absolute',
          insetInlineStart: 0,
          top: 0,
          bottom: 0,
          width: 4,
          bgcolor: `${meta.palette}.main`,
        },
      }}
    >
      <Stack spacing={1}>
        <Stack direction="row" spacing={1} justifyContent="space-between">
          <Stack spacing={0.5} sx={{ minWidth: 0 }}>
            <Typography variant="caption" color="text.secondary">
              سفارش شماره
            </Typography>
            <Typography variant="subtitle1" fontWeight={900} sx={{ overflowWrap: 'anywhere' }}>
              {order.number}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {createdAt}
            </Typography>
          </Stack>
          <Stack spacing={0.5} alignItems="flex-end" sx={{ minWidth: 0 }}>
            <Chip
              label={meta.label}
              size="small"
              sx={{
                height: 28,
                fontWeight: 800,
                backgroundColor: `rgba(var(--mui-palette-${meta.palette}-mainChannel) / 0.12)`,
                color: `var(--mui-palette-${meta.palette}-main)`,
              }}
            />
            <Typography variant="subtitle1" fontWeight={900} noWrap>
              {formatPrice(order.grandTotal)}
            </Typography>
          </Stack>
        </Stack>

        <OrderProgress order={order} />

        <Accordion
          disableGutters
          elevation={0}
          sx={{
            border: '1px solid',
            borderColor: 'divider',
            borderRadius: '8px !important',
            '&::before': { display: 'none' },
          }}
        >
          <AccordionSummary expandIcon={<ExpandMoreRoundedIcon />}>
            <Typography variant="body2" fontWeight={800}>
              جزئیات سفارش و {order.lines.length.toLocaleString('fa-IR')} کالا
            </Typography>
          </AccordionSummary>
          <AccordionDetails sx={{ pt: 0 }}>
            <Stack spacing={1}>
              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                spacing={1}
                justifyContent="space-between"
              >
                <Typography
                  variant="body2"
                  color="text.secondary"
                  sx={{ overflowWrap: 'anywhere' }}
                >
                  روش ارسال: <strong>{order.transportName}</strong>
                  {shippingLocation ? ` • مقصد: ${shippingLocation}` : ''}
                </Typography>
                {order.appliedOfferCode ? (
                  <Chip
                    label={`کد تخفیف: ${order.appliedOfferCode}`}
                    size="small"
                    sx={{
                      backgroundColor: 'rgba(var(--mui-palette-info-mainChannel) / 0.12)',
                      color: 'var(--mui-palette-info-main)',
                    }}
                  />
                ) : null}
              </Stack>

              <Grid container spacing={0.75}>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <Paper
                    elevation={0}
                    sx={{
                      p: 1,
                      borderRadius: 1.5,
                      border: '1px solid',
                      borderColor: 'divider',
                      bgcolor: 'grey.50',
                    }}
                  >
                    <Typography variant="caption" color="text.secondary">
                      {paymentInfoLabel}
                    </Typography>
                    <Typography variant="subtitle2" fontWeight={900}>
                      {paymentInfoValue}
                    </Typography>
                  </Paper>
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <Paper
                    elevation={0}
                    sx={{
                      p: 1,
                      borderRadius: 1.5,
                      border: '1px solid',
                      borderColor: 'divider',
                      bgcolor: 'grey.50',
                    }}
                  >
                    <Typography variant="caption" color="text.secondary">
                      پرداخت هزینه ارسال
                    </Typography>
                    <Typography variant="subtitle2" fontWeight={900}>
                      {getShippingPaymentLabel(order.shippingPaymentMethod)}
                    </Typography>
                  </Paper>
                </Grid>
              </Grid>

              <OrderLineItems order={order} />

              <Stack
                direction={{ xs: 'column', md: 'row' }}
                spacing={2}
                justifyContent="space-between"
                alignItems={{ xs: 'flex-start', md: 'center' }}
              >
                <Typography variant="body2" color="text.secondary">
                  جمع کالاها: {formatPrice(order.subtotal)} • تخفیف:{' '}
                  {formatPrice(order.discountTotal)} •{' '}
                  {order.shippingPaymentMethod === 'on_delivery'
                    ? 'هزینه ارسال هنگام تحویل دریافت می‌شود'
                    : `هزینه ارسال: ${formatPrice(order.shippingPrice ?? order.shippingTotal)}`}{' '}
                  • {getOrderSettlementLabel(order)}
                </Typography>
                <Stack direction="row" spacing={1} alignItems="baseline">
                  <Typography variant="body2" color="text.secondary">
                    {amountMeta.totalLabel}:
                  </Typography>
                  <Typography variant="h5" fontWeight={800}>
                    {formatPrice(order.grandTotal)}
                  </Typography>
                  {order.shippingPaymentMethod === 'on_delivery' ? (
                    <Typography variant="body2" color="text.secondary">
                      • پرداخت حمل هنگام تحویل
                    </Typography>
                  ) : null}
                </Stack>
              </Stack>
            </Stack>
          </AccordionDetails>
        </Accordion>

        <OrderFooter
          order={order}
          copiedOrderId={copiedOrderId}
          onCopyAddress={onCopyAddress}
          onDownloadInvoice={onDownloadInvoice}
          onReorder={onReorder}
        />
      </Stack>
    </Paper>
  );
}
