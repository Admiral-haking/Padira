'use client';
import Link from 'next/link';
import { Alert, Box, Button, Container, Grid, Paper, Stack, Typography } from '@mui/material';
import { formatPrice } from './orders-helpers';
import LoadingState from './components/LoadingState';
import EmptyState from './components/EmptyState';
import PrintableInvoice from './components/PrintableInvoice';
import OrderCard from './components/OrderCard';
import ContextHelpButton from '@/components/help/context-help-button';

import type { useOrdersViewController } from './index.orders-view-controller';

type Model = ReturnType<typeof useOrdersViewController>;

export function renderOrdersView(model: Model) {
  const {
    status,
    openLogin,
    invoiceToPrint,
    copiedOrderId,
    printRef,
    downloadInvoice,
    copyAddress,
    itemsCount,
    siteInfo,
    userId,
    orders,
    error,
    ordersLoading,
    reloadOrders,
    sortedOrders,
    summary,
    isAuthenticating,
    friendlyName,
    reorderOrder,
  } = model;
  if (!isAuthenticating && status === 'unauthenticated') {
    return (
      <Container maxWidth="md" sx={{ py: { xs: 2, md: 4 } }}>
        <Paper
          elevation={0}
          sx={{
            p: { xs: 2, md: 3 },
            borderRadius: 1,
            textAlign: 'center',
            border: '1px solid',
            borderColor: 'divider',
          }}
        >
          <Stack direction="row" justifyContent="center" alignItems="center" gap={0.5}>
            <Typography component="h1" variant="h4" fontWeight={800} gutterBottom>
              برای مشاهده سفارش‌ها وارد حساب کاربری شوید
            </Typography>
            <ContextHelpButton label="ورود برای مشاهده سفارش‌ها" />
          </Stack>
          <Typography variant="body1" color="text.secondary" sx={{ mb: 3 }}>
            وضعیت سفارش‌ها، رسید پرداخت و جزئیات ارسال فقط برای کاربران وارد شده قابل مشاهده است.
          </Typography>
          <Button
            onClick={() => openLogin()}
            variant="contained"
            size="large"
            sx={{ px: 3, borderRadius: 1 }}
          >
            ورود به حساب کاربری
          </Button>
        </Paper>
      </Container>
    );
  }

  return (
    <Box sx={{ py: { xs: 1.5, md: 2.5 } }}>
      <Box sx={{ position: 'fixed', inset: 0, pointerEvents: 'none', opacity: 0, zIndex: -1 }}>
        <Box ref={printRef} dir="rtl">
          <PrintableInvoice order={invoiceToPrint} siteInfo={siteInfo} />
        </Box>
      </Box>
      <Container maxWidth="lg">
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          alignItems={{ xs: 'stretch', sm: 'center' }}
          justifyContent="space-between"
          gap={1}
          sx={{ mb: 1.5 }}
        >
          <Box>
            <Stack direction="row" alignItems="center" gap={0.5}>
              <Typography component="h1" sx={{ fontSize: { xs: 19, md: 22 }, fontWeight: 750 }}>
                سفارش‌های {friendlyName}
              </Typography>
              <ContextHelpButton label="پیگیری سفارش‌ها" />
            </Stack>
            <Typography variant="body2" color="text.secondary">
              وضعیت ارسال و جزئیات خریدها را اینجا ببینید.
            </Typography>
          </Box>
          <Stack direction="row" gap={1}>
            {!!itemsCount ? (
              <Button component={Link} href="/cart" variant="contained" color="secondary">
                مشاهده سبد خرید
              </Button>
            ) : null}
            <Button component={Link} href="/store" variant="outlined" color="inherit">
              فروشگاه
            </Button>
          </Stack>
        </Stack>

        <Paper variant="outlined" sx={{ p: 1, mb: 1.5, borderRadius: 1 }}>
          <Grid container spacing={1}>
            {[
              ['همه سفارش‌ها', `${summary.all}`],
              ['پرداخت‌شده', `${summary.paid}`],
              ['در انتظار', `${summary.pending}`],
              ['مجموع خرید', formatPrice(summary.spent)],
            ].map(([label, value], index) => (
              <Grid key={label} size={{ xs: 6, md: 3 }}>
                <Box
                  sx={{
                    px: 1.5,
                    py: 0.5,
                    borderInlineStart: index ? '1px solid' : 0,
                    borderColor: 'divider',
                  }}
                >
                  <Typography variant="caption" color="text.secondary">
                    {label}
                  </Typography>
                  <Typography variant="subtitle1" fontWeight={900}>
                    {value}
                  </Typography>
                </Box>
              </Grid>
            ))}
          </Grid>
        </Paper>

        {error ? (
          <Alert
            severity="error"
            sx={{ borderRadius: 1, mb: 4 }}
            action={
              <Button color="inherit" size="small" onClick={() => void reloadOrders()}>
                تلاش دوباره
              </Button>
            }
          >
            در بارگذاری سفارش‌ها مشکلی پیش آمده است. لطفاً دوباره تلاش کنید.
          </Alert>
        ) : null}

        {ordersLoading || isAuthenticating ? (
          <LoadingState />
        ) : sortedOrders.length === 0 ? (
          <EmptyState />
        ) : (
          <Stack spacing={1}>
            {sortedOrders.map((order) => (
              <OrderCard
                key={order._id || order.number}
                order={order}
                copiedOrderId={copiedOrderId}
                onCopyAddress={copyAddress}
                onDownloadInvoice={downloadInvoice}
                onReorder={reorderOrder}
              />
            ))}
          </Stack>
        )}
      </Container>
    </Box>
  );
}
