'use client';

import { useCart } from '@/hooks/cart/useCart';
import { Box, Button, Chip, Divider, Paper, Stack, Typography } from '@mui/material';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import ErrorRoundedIcon from '@mui/icons-material/ErrorRounded';
import StorefrontRoundedIcon from '@mui/icons-material/StorefrontRounded';
import ReceiptLongRoundedIcon from '@mui/icons-material/ReceiptLongRounded';
import Link from 'next/link';
import { useEffect } from 'react';
import { clearCheckoutSession } from '@/components/cart/checkout-session';
import { PADIRA_FALLBACK_ASSETS } from '@/content/padira-demo-content';

function formatPublicPaymentCode(value?: string): string | undefined {
  if (!value) return undefined;
  const digits = value.replace(/\D/g, '');
  if (digits.length >= 5) {
    return digits.slice(-5);
  }
  if (digits.length > 0) {
    return digits.padStart(5, '0');
  }

  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) % 90_000;
  }
  return String(hash + 10_000);
}

export default function PaymentVerificationView({
  invoiceNumber,
  status,
  message,
  transactionId,
}: {
  invoiceNumber?: string;
  status: boolean;
  message?: string;
  transactionId?: string;
}) {
  const { clear } = useCart();
  const publicPaymentCode = formatPublicPaymentCode(transactionId);

  useEffect(() => {
    if (!status) return;

    localStorage.removeItem('offerX');
    clearCheckoutSession();
    clear();
  }, [status]);

  const accent = status ? 'var(--mui-palette-success-main)' : 'var(--mui-palette-error-main)';
  const accentCh = status
    ? 'var(--mui-palette-success-mainChannel)'
    : 'var(--mui-palette-error-mainChannel)';
  return (
    <Box
      sx={{
        minHeight: '70dvh',
        display: 'flex',
        alignItems: 'center',
        bgcolor: 'background.default',
      }}
    >
      <Box sx={{ width: '100%', maxWidth: 460, mx: 'auto', px: 2, py: { xs: 5, md: 8 } }}>
        <Paper
          elevation={0}
          sx={{
            borderRadius: 1,
            p: { xs: 3, sm: 4 },
            textAlign: 'center',
            border: '1px solid var(--mui-palette-divider)',
            boxShadow: 'none',
            backgroundColor: 'var(--mui-palette-background-paper)',
          }}
        >
          <Stack alignItems="center" gap={2}>
            <Box
              sx={{
                width: 64,
                height: 64,
                borderRadius: '50%',
                display: 'grid',
                placeItems: 'center',
                background: `rgba(${accentCh} / 0.12)`,
                color: accent,
              }}
            >
              {status ? (
                <CheckCircleRoundedIcon sx={{ fontSize: 42 }} />
              ) : (
                <ErrorRoundedIcon sx={{ fontSize: 42 }} />
              )}
            </Box>

            {status && (
              <Box
                component="img"
                src={PADIRA_FALLBACK_ASSETS.materials}
                alt=""
                aria-hidden="true"
                sx={{ width: 180, maxWidth: '70%', borderRadius: 1 }}
              />
            )}

            <Typography variant="h5" fontWeight={800} sx={{ color: accent }}>
              {status ? 'پرداخت موفق بود' : 'پرداخت ناموفق'}
            </Typography>

            <Typography variant="body2" color="text.secondary">
              {message ||
                (status
                  ? 'سفارش شما ثبت شد و در حال پردازش است.'
                  : 'پرداخت تایید نشد. اگر مبلغی کسر شده باشد، نتیجه را در سفارش‌ها بررسی کنید یا با پشتیبانی تماس بگیرید.')}
            </Typography>

            {(invoiceNumber || (status && publicPaymentCode)) && (
              <>
                <Divider flexItem sx={{ my: 0.5 }} />
                <Stack gap={1} width="100%" alignItems="center">
                  {!!invoiceNumber && (
                    <Stack direction="row" gap={1} alignItems="center">
                      <Typography variant="caption" color="text.secondary">
                        شماره فاکتور
                      </Typography>
                      <Chip
                        size="small"
                        label={invoiceNumber}
                        sx={{ fontFamily: 'monospace', fontWeight: 700 }}
                      />
                    </Stack>
                  )}
                  {status && !!publicPaymentCode && (
                    <Stack direction="row" gap={1} alignItems="center">
                      <Typography variant="caption" color="text.secondary">
                        کد پیگیری پرداخت
                      </Typography>
                      <Chip
                        size="small"
                        label={publicPaymentCode}
                        dir="ltr"
                        sx={{ fontFamily: 'monospace', fontWeight: 700 }}
                      />
                    </Stack>
                  )}
                </Stack>
              </>
            )}

            <Stack direction={{ xs: 'column', sm: 'row' }} gap={1.5} width="100%" mt={1}>
              {status ? (
                <Button
                  fullWidth
                  LinkComponent={Link}
                  href="/orders"
                  variant="contained"
                  startIcon={<ReceiptLongRoundedIcon />}
                  sx={{ borderRadius: 1, py: 1.1, fontWeight: 700 }}
                >
                  سفارش‌های من
                </Button>
              ) : (
                <Button
                  fullWidth
                  LinkComponent={Link}
                  href="/cart"
                  variant="contained"
                  color="error"
                  sx={{ borderRadius: 1, py: 1.1, fontWeight: 700 }}
                >
                  بازگشت به سبد خرید
                </Button>
              )}
              <Button
                fullWidth
                LinkComponent={Link}
                href="/store"
                variant="outlined"
                startIcon={<StorefrontRoundedIcon />}
                sx={{ borderRadius: 1, py: 1.1 }}
              >
                فروشگاه
              </Button>
            </Stack>
          </Stack>
        </Paper>
      </Box>
    </Box>
  );
}
