'use client';
import { useEffect, useMemo, useRef, useState, useTransition } from 'react';
import useRequestCache from '@/hooks/use-request-cache';
import Link from 'next/link';
import { useReactToPrint } from 'react-to-print';
import {
  Alert,
  Button,
  Box,
  Card,
  CardContent,
  Chip,
  Container,
  Divider,
  Grid,
  IconButton,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Stack,
  Tooltip,
  Typography,
  CardHeader,
} from '@mui/material';
import ReplyRoundedIcon from '@mui/icons-material/ReplyRounded';
import LocalShippingRoundedIcon from '@mui/icons-material/LocalShippingRounded';
import PaymentsRoundedIcon from '@mui/icons-material/PaymentsRounded';
import PhoneRoundedIcon from '@mui/icons-material/PhoneRounded';
import PersonRoundedIcon from '@mui/icons-material/PersonRounded';
import PlaceRoundedIcon from '@mui/icons-material/PlaceRounded';
import PercentRoundedIcon from '@mui/icons-material/PercentRounded';
import ScheduleRoundedIcon from '@mui/icons-material/ScheduleRounded';
import InvoiceLinesTable, { type InvoiceLineView } from './components/InvoiceLinesTable';
import SnappPayUpdateDialog, {
  type SnappPayUpdatePayload,
  type SnappPayUpdateSummary,
} from './components/SnappPayUpdateDialog';
import ProgressUpdateForm, { type InvoiceProgressView } from './components/ProgressUpdateForm';
import StatusChip from './components/StatusChip';
import StatusUpdateForm from './components/StatusUpdateForm';
import {
  formatToman,
  STATUS_LABELS,
  INVOICE_STATUSES,
  PROGRESS_LABELS,
  type InvoiceStatus,
} from './constants';
import { ContentCopy } from '@mui/icons-material';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import EditOrderDetailsDialog from './components/EditOrderDetailsDialog';
import { toast } from 'sonner';
import { copyShippingText } from '@/orders/utils/shippingText';
import {
  cancelSnappPayInvoiceAction,
  updateSnappPayInvoiceAction,
} from '@/app/admin/orders/[id]/actions';
import ReceiptToPrint from './components/ReceiptToPrint';
import AuditHistory from '@/components/admin/audit-history';
import TapinShipmentCard from './components/TapinShipmentCard';
import CopyableOrderValue, { copyOrderValue } from '@/components/admin/copyable-order-value';
import InvoicePaymentCard from './components/InvoicePaymentCard';
import { InvoiceTotalsCard } from './components/InvoiceTotalsCard';
import {
  dateFormatter,
  serializeInvoice,
  fetchInvoice,
  type InvoiceView,
  type FetchError,
} from './detail-helpers';
import { InvoiceDetailProps } from './detail';
import { resolveSnappPayMutationError } from './snapp-pay-error-messages';
import { buildSnappPayDetailModel } from './snapp-pay-detail-model';
import { buildInvoiceDetailDisplayModel } from './invoice-detail-display-model';
import { ORDER_DETAIL_SECTION_GAP } from './order-detail-layout';
import { InvoiceDetailState } from './components/InvoiceDetailState';

/**
 * One vertical rhythm for the page: header→grid, column→column and card→card
 * all use it. Three different values (32/24/24) made the top of the page read
 * looser than the rest.
 */
import type { useInvoiceDetailViewController } from './detail.invoice-detail-view-controller';

type Model = ReturnType<typeof useInvoiceDetailViewController>;

export function renderInvoiceDetailView(model: Model) {
  const {
    invoiceId,
    data,
    error,
    isLoading,
    mutate,
    invoice,
    variantIds,
    presenceData,
    presence,
    currentStatus,
    setCurrentStatus,
    isSnappPayPending,
    startSnappPayTransition,
    isSnappPayUpdateDialogOpen,
    setSnappPayUpdateDialogOpen,
    editOpen,
    setEditOpen,
    printRef,
    handlePrint,
  } = model;
  if (isLoading) {
    return <InvoiceDetailState loading />;
  }

  if (error) {
    const message = error instanceof Error ? error.message : 'خطا در دریافت سفارش';
    const isNotFound = (error as FetchError).status === 404;
    return <InvoiceDetailState error={message} notFound={isNotFound} />;
  }

  if (!invoice) {
    return <InvoiceDetailState />;
  }

  const {
    statusValue,
    reachedStatuses,
    progressView,
    freezeDeadlineLabel,
    isFrozen,
    createdDate,
    updatedDate,
    customerName,
    shippingPaymentMethod,
    shippingPaymentLabel,
    shippingCostLabel,
  } = buildInvoiceDetailDisplayModel(invoice, currentStatus);
  const handleCopyShippingText = () => {
    copyShippingText({
      customerName,
      customerPhone: invoice.addressSnapshot?.phone,
      postalCode: invoice.addressSnapshot?.postalCode,
      state: invoice.addressSnapshot?.state,
      city: invoice.addressSnapshot?.city,
      address: invoice.addressSnapshot?.address,
      items: invoice.lines.map((line) => ({
        title: line.title,
        variantSummary: line.variantSummary,
        quantity: line.quantity ?? line.requestedQty ?? 0,
      })),
    })
      .then(() => toast.success('متن ارسال سفارش کپی شد.'))
      .catch(() => toast.error('کپی متن ارسال انجام نشد.'));
  };
  const {
    paymentMethod,
    paymentTransactionId,
    paymentToken,
    paymentStatus,
    canMutateSnappPay,
    snappPaySingleItem,
    initialSnappPayAmountToman,
    defaultExternalSourceAmountToman,
    defaultCartId,
    defaultTaxAmountToman,
    snappPayInitialPayload,
  } = buildSnappPayDetailModel(invoice);

  const handleOpenSnappPayUpdateDialog = () => {
    setSnappPayUpdateDialogOpen(true);
  };

  const handleSnappPayUpdateSubmit = (
    payload: SnappPayUpdatePayload,
    summary: SnappPayUpdateSummary,
  ) => {
    const confirmed = window.confirm(
      'آپدیت اسنپ‌پی غیرقابل بازگشت است. مبلغ نهایی جدید ' +
        formatToman(summary.amountToman) +
        ' خواهد بود. ادامه می‌دهید؟',
    );
    if (!confirmed) return;

    startSnappPayTransition(async () => {
      const result = await updateSnappPayInvoiceAction(invoice.id, payload);
      if (!result.ok) {
        toast.error(resolveSnappPayMutationError(result.reason, result.code));
        return;
      }
      toast.success('آپدیت اسنپ‌پی انجام شد.');
      setSnappPayUpdateDialogOpen(false);
      void mutate();
    });
  };

  const handleSnappPayCancel = () => {
    const confirmed = window.confirm(
      'کنسل کامل اسنپ‌پی غیرقابل بازگشت است و کل سبد برگشت می‌خورد. ادامه می‌دهید؟',
    );
    if (!confirmed) return;

    startSnappPayTransition(async () => {
      const result = await cancelSnappPayInvoiceAction(invoice.id);
      if (!result.ok) {
        toast.error(resolveSnappPayMutationError(result.reason, result.code));
        return;
      }
      toast.success('کنسل اسنپ‌پی انجام شد.');
      setCurrentStatus('canceled');
      void mutate();
    });
  };

  return (
    // The page had no Container: it ran edge-to-edge, so on a wide monitor the
    // 8/4 split stretched far past a readable measure. `xl` with the same
    // padding as the dashboard puts it on the admin area's column.
    <Container maxWidth="xl" sx={{ py: { xs: 2, md: 3 }, px: { xs: 1.5, sm: 2 } }}>
      {/* One rhythm for the whole page. The header used to sit 32px from the
          grid while cards sat 24px apart, so the top of the page read looser
          than the rest of it. */}
      <Stack spacing={ORDER_DETAIL_SECTION_GAP}>
        <Stack direction="row" alignItems="center" justifyContent="space-between" gap={2}>
          <Stack spacing={1} sx={{ minWidth: 0 }}>
            <Typography component="h1" sx={{ fontSize: { xs: 18, md: 21 }, fontWeight: 800 }}>
              <CopyableOrderValue label="شماره سفارش" value={invoice.number}>
                سفارش #{invoice.number}
              </CopyableOrderValue>
            </Typography>
            <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
              <StatusChip status={statusValue} size="medium" />
              <Tooltip title="برای کپی زمان ثبت کلیک کنید">
                <Chip
                  icon={<ScheduleRoundedIcon />}
                  label={createdDate}
                  variant="outlined"
                  size="small"
                  onClick={() => void copyOrderValue('زمان ثبت', createdDate)}
                  aria-label="کپی زمان ثبت"
                  sx={{ borderRadius: 1, borderColor: 'divider' }}
                />
              </Tooltip>
            </Stack>
          </Stack>
          <Tooltip title="بازگشت به فهرست سفارش‌ها">
            <IconButton LinkComponent={Link} href="/admin/orders" sx={{ flexShrink: 0 }}>
              <ReplyRoundedIcon />
            </IconButton>
          </Tooltip>
        </Stack>

        <Grid container spacing={ORDER_DETAIL_SECTION_GAP}>
          <Grid size={{ xs: 12, md: 8 }}>
            <Stack spacing={ORDER_DETAIL_SECTION_GAP}>
              <Card variant="outlined" sx={{ borderRadius: 1 }}>
                <CardContent>
                  <Stack spacing={2}>
                    <Typography variant="h6">اقلام سفارش</Typography>
                    <InvoiceLinesTable lines={invoice.lines} presence={presence} />
                  </Stack>
                </CardContent>
              </Card>

              <Card variant="outlined" sx={{ borderRadius: 1 }}>
                <CardHeader
                  title="اطلاعات ارسال"
                  action={
                    <Stack direction="row" gap={0.5}>
                      <Tooltip title="ویرایش مشخصات">
                        <IconButton onClick={() => setEditOpen(true)}>
                          <EditOutlinedIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="کپی متن ارسال">
                        <IconButton onClick={handleCopyShippingText}>
                          <ContentCopy fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </Stack>
                  }
                />
                <CardContent>
                  <Stack spacing={2}>
                    <List disablePadding>
                      <ListItem disablePadding>
                        <ListItemButton
                          onClick={() => void copyOrderValue('روش ارسال', invoice.transportName)}
                          title="برای کپی کلیک کنید"
                          aria-label="کپی روش ارسال"
                        >
                          <ListItemIcon>
                            <LocalShippingRoundedIcon color="primary" />
                          </ListItemIcon>
                          <ListItemText primary="روش ارسال" secondary={invoice.transportName} />
                          <ContentCopy fontSize="small" color="action" aria-hidden="true" />
                        </ListItemButton>
                      </ListItem>
                      <ListItem disablePadding>
                        <ListItemButton
                          onClick={() =>
                            void copyOrderValue('نحوه پرداخت هزینه ارسال', shippingPaymentLabel)
                          }
                          title="برای کپی کلیک کنید"
                          aria-label="کپی نحوه پرداخت هزینه ارسال"
                        >
                          <ListItemIcon>
                            <PaymentsRoundedIcon color="primary" />
                          </ListItemIcon>
                          <ListItemText
                            primary="نحوه پرداخت هزینه ارسال"
                            secondary={shippingPaymentLabel}
                          />
                          <ContentCopy fontSize="small" color="action" aria-hidden="true" />
                        </ListItemButton>
                      </ListItem>
                      <ListItem disablePadding>
                        <ListItemButton
                          onClick={() =>
                            void copyOrderValue('استان', invoice.addressSnapshot?.state)
                          }
                          title="برای کپی کلیک کنید"
                          aria-label="کپی استان"
                        >
                          <ListItemIcon>
                            <PlaceRoundedIcon color="primary" />
                          </ListItemIcon>
                          <ListItemText
                            primary="استان"
                            secondary={invoice.addressSnapshot?.state ?? '—'}
                          />
                          <ContentCopy fontSize="small" color="action" aria-hidden="true" />
                        </ListItemButton>
                      </ListItem>
                      <ListItem disablePadding>
                        <ListItemButton
                          onClick={() => void copyOrderValue('شهر', invoice.addressSnapshot?.city)}
                          title="برای کپی کلیک کنید"
                          aria-label="کپی شهر"
                        >
                          <ListItemIcon>
                            <PlaceRoundedIcon color="primary" />
                          </ListItemIcon>
                          <ListItemText
                            primary="شهر"
                            secondary={invoice.addressSnapshot?.city ?? '—'}
                          />
                          <ContentCopy fontSize="small" color="action" aria-hidden="true" />
                        </ListItemButton>
                      </ListItem>
                      <ListItem disablePadding>
                        <ListItemButton
                          onClick={() =>
                            void copyOrderValue('آدرس کامل', invoice.addressSnapshot?.address)
                          }
                          title="برای کپی کلیک کنید"
                          aria-label="کپی آدرس کامل"
                        >
                          <ListItemIcon>
                            <PlaceRoundedIcon color="primary" />
                          </ListItemIcon>
                          <ListItemText
                            primary="آدرس کامل"
                            secondary={invoice.addressSnapshot?.address ?? '—'}
                          />
                          <ContentCopy fontSize="small" color="action" aria-hidden="true" />
                        </ListItemButton>
                      </ListItem>
                      <ListItem disablePadding>
                        <ListItemButton
                          onClick={() =>
                            void copyOrderValue('کد پستی', invoice.addressSnapshot?.postalCode)
                          }
                          title="برای کپی کلیک کنید"
                          aria-label="کپی کد پستی"
                        >
                          <ListItemIcon>
                            <PlaceRoundedIcon color="primary" />
                          </ListItemIcon>
                          <ListItemText
                            primary="کد پستی"
                            secondary={invoice.addressSnapshot?.postalCode ?? '—'}
                          />
                          <ContentCopy fontSize="small" color="action" aria-hidden="true" />
                        </ListItemButton>
                      </ListItem>
                      <ListItem disablePadding>
                        <ListItemButton
                          onClick={() =>
                            void copyOrderValue('شماره تماس', invoice.addressSnapshot?.phone)
                          }
                          title="برای کپی کلیک کنید"
                          aria-label="کپی شماره تماس"
                        >
                          <ListItemIcon>
                            <PhoneRoundedIcon color="primary" />
                          </ListItemIcon>
                          <ListItemText
                            primary="شماره تماس"
                            secondary={invoice.addressSnapshot?.phone ?? '—'}
                          />
                          <ContentCopy fontSize="small" color="action" aria-hidden="true" />
                        </ListItemButton>
                      </ListItem>
                      <ListItem disablePadding>
                        <ListItemButton
                          onClick={() => void copyOrderValue('گیرنده', customerName)}
                          title="برای کپی کلیک کنید"
                          aria-label="کپی نام گیرنده"
                        >
                          <ListItemIcon>
                            <PersonRoundedIcon color="primary" />
                          </ListItemIcon>
                          <ListItemText primary="گیرنده" secondary={customerName || '—'} />
                          <ContentCopy fontSize="small" color="action" aria-hidden="true" />
                        </ListItemButton>
                      </ListItem>
                    </List>
                  </Stack>
                </CardContent>
              </Card>
            </Stack>
          </Grid>

          <Grid size={{ xs: 12, md: 4 }}>
            <Stack spacing={ORDER_DETAIL_SECTION_GAP}>
              <Button variant="contained" fullWidth onClick={() => handlePrint?.()}>
                پرینت فاکتور
              </Button>
              <TapinShipmentCard invoice={invoice} onChanged={() => void mutate()} />
              <InvoicePaymentCard
                paymentMethod={paymentMethod}
                invoicePaymentMethod={invoice.paymentMethod}
                paymentStatus={paymentStatus}
                paymentTransactionId={paymentTransactionId}
                paymentToken={paymentToken}
                canMutateSnappPay={canMutateSnappPay}
                isPending={isSnappPayPending}
                isSingleItem={snappPaySingleItem}
                onUpdate={handleOpenSnappPayUpdateDialog}
                onCancel={handleSnappPayCancel}
              />
              <InvoiceTotalsCard
                subtotal={invoice.subtotal}
                discountTotal={invoice.discountTotal}
                shippingCostLabel={shippingCostLabel}
                grandTotal={invoice.grandTotal}
              />

              <Card variant="outlined" sx={{ borderRadius: 1 }}>
                <CardContent>
                  <Stack spacing={2}>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <Typography variant="h6">وضعیت سفارش</Typography>
                      <Chip
                        label={STATUS_LABELS[statusValue]}
                        color="primary"
                        variant="outlined"
                        size="small"
                      />
                    </Stack>
                    {/* Deliberately not disabled for SnappPay orders. Blocking the
                        form here meant an order that landed in the wrong status —
                        a replayed gateway callback cancelling a settled invoice,
                        say — could not be put right from the panel at all. The
                        warning below carries the same message the disable was
                        making, without taking the correction away. */}
                    <StatusUpdateForm
                      invoiceId={invoice.id}
                      status={statusValue}
                      disabled={isFrozen}
                      onStatusChange={(next) => {
                        setCurrentStatus(next);
                        void mutate();
                      }}
                    />
                    {canMutateSnappPay && !isFrozen ? (
                      <Alert severity="warning" variant="outlined">
                        این سفارش پرداخت اسنپ‌پی نهایی‌شده دارد. تغییر وضعیت از اینجا فقط وضعیت
                        سفارش را عوض می‌کند و پولی به مشتری برنمی‌گرداند؛ برای برگشت وجه از دکمه
                        «کنسل کامل اسنپ‌پی» در بخش اطلاعات پرداخت استفاده کنید.
                      </Alert>
                    ) : null}
                    {isFrozen ? (
                      <Alert severity="warning" variant="outlined">
                        {freezeDeadlineLabel
                          ? `این سفارش از ${freezeDeadlineLabel} قفل شده و امکان تغییر وضعیت یا مرحله وجود ندارد.`
                          : 'این سفارش به دلیل تکمیل فرآیند قفل شده و امکان تغییر وضعیت یا مرحله وجود ندارد.'}
                      </Alert>
                    ) : null}
                    <Divider flexItem />
                    <Stack spacing={1.5}>
                      <Typography variant="subtitle2" color="text.secondary">
                        پیشرفت وضعیت
                      </Typography>
                      <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
                        {INVOICE_STATUSES.map((item) => (
                          <Chip
                            key={item}
                            label={STATUS_LABELS[item]}
                            color={reachedStatuses.has(item) ? 'success' : 'default'}
                            variant={reachedStatuses.has(item) ? 'filled' : 'outlined'}
                            size="small"
                          />
                        ))}
                      </Stack>
                    </Stack>
                  </Stack>
                </CardContent>
              </Card>

              <Card variant="outlined" sx={{ borderRadius: 1 }}>
                <CardContent>
                  <Stack spacing={2}>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <Typography variant="h6">مراحل ارسال</Typography>
                      <Chip
                        label={
                          progressView?.current
                            ? PROGRESS_LABELS[progressView.current].title
                            : 'ثبت نشده'
                        }
                        color={progressView?.current === 'order-finished' ? 'success' : 'default'}
                        size="small"
                        variant={progressView?.current ? 'filled' : 'outlined'}
                      />
                    </Stack>
                    <ProgressUpdateForm
                      invoiceId={invoice.id}
                      status={statusValue}
                      progress={progressView}
                      isFrozen={isFrozen}
                      freezeDeadline={freezeDeadlineLabel}
                      onProgressChange={() => {
                        void mutate();
                      }}
                    />
                  </Stack>
                </CardContent>
              </Card>

              <AuditHistory entity="order" entityId={invoice.id} title="تاریخچه تغییرات سفارش" />

              {invoice.appliedOfferCode && (
                <Card variant="outlined" sx={{ borderRadius: 1 }}>
                  <CardContent>
                    <Stack spacing={1.5}>
                      <Stack direction="row" spacing={1} alignItems="center">
                        <PercentRoundedIcon color="primary" />
                        <Typography variant="subtitle1" fontWeight={600}>
                          کد تخفیف اعمال شده
                        </Typography>
                      </Stack>
                      <Typography variant="h6">{invoice.appliedOfferCode}</Typography>
                      <Typography variant="body2" color="text.secondary">
                        نوع: {invoice.offerType ?? 'نامشخص'}
                      </Typography>
                    </Stack>
                  </CardContent>
                </Card>
              )}

              <Card variant="outlined" sx={{ borderRadius: 1 }}>
                <CardContent>
                  <Stack spacing={1}>
                    <Typography variant="subtitle2" color="text.secondary">
                      آخرین به‌روزرسانی
                    </Typography>
                    <Typography variant="body2">{updatedDate}</Typography>
                  </Stack>
                </CardContent>
              </Card>
            </Stack>
          </Grid>
        </Grid>

        <SnappPayUpdateDialog
          open={isSnappPayUpdateDialogOpen}
          onClose={() => setSnappPayUpdateDialogOpen(false)}
          lines={invoice.lines}
          defaultCartId={defaultCartId}
          // Fallback build (no stored gateway request): items now carry the
          // pre-coupon lineTotal (matching the token), so the order coupon must
          // be carried in discountAmount — exactly like the token's payload.
          defaultDiscountAmountToman={invoice.discountTotal ?? 0}
          defaultExternalSourceAmountToman={defaultExternalSourceAmountToman}
          defaultShippingAmountToman={invoice.shippingTotal}
          defaultTaxAmountToman={defaultTaxAmountToman}
          initialPayload={snappPayInitialPayload}
          originalAmountToman={initialSnappPayAmountToman}
          isSubmitting={isSnappPayPending}
          onSubmit={handleSnappPayUpdateSubmit}
        />

        <EditOrderDetailsDialog
          open={editOpen}
          onClose={() => {
            setEditOpen(false);
            // Re-fetch so the card shows what was actually persisted rather than
            // the draft the dialog held.
            void mutate();
          }}
          invoiceId={invoiceId}
          initial={{
            fname: invoice.addressSnapshot?.fname ?? '',
            lname: invoice.addressSnapshot?.lname ?? '',
            phone: invoice.addressSnapshot?.phone ?? '',
            state: invoice.addressSnapshot?.state ?? '',
            city: invoice.addressSnapshot?.city ?? '',
            address: invoice.addressSnapshot?.address ?? '',
            postalCode: invoice.addressSnapshot?.postalCode ?? '',
            transportName: invoice.transportName ?? '',
            shippingAmount:
              invoice.shippingPaymentMethod === 'on_delivery'
                ? invoice.shippingDeferred || invoice.shippingPrice || 0
                : invoice.shippingTotal || 0,
          }}
        />

        <Box sx={{ position: 'fixed', top: -10000, left: -10000 }}>
          {invoice ? <ReceiptToPrint ref={printRef} invoice={invoice} /> : null}
        </Box>
      </Stack>
    </Container>
  );
}
