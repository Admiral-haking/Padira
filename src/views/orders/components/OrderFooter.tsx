import Link from 'next/link';
import { Box, Button, Chip, Stack, Tooltip, Typography } from '@mui/material';
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded';
import ContentCopyRoundedIcon from '@mui/icons-material/ContentCopyRounded';
import CheckRoundedIcon from '@mui/icons-material/CheckRounded';
import ReplayRoundedIcon from '@mui/icons-material/ReplayRounded';

import type { Invoice } from '../orders-types';

type OrderFooterProps = {
  order: Invoice;
  copiedOrderId: string | null;
  onCopyAddress: (order: Invoice) => void;
  onDownloadInvoice: (order: Invoice) => void;
  onReorder: (order: Invoice) => void;
};

export default function OrderFooter({
  order,
  copiedOrderId,
  onCopyAddress,
  onDownloadInvoice,
  onReorder,
}: OrderFooterProps) {
  const isCopied = copiedOrderId === (order._id || order.number);
  const canReorder =
    order.status === 'canceled' ||
    order.status === 'refunded' ||
    order.progress?.current === 'order-finished';

  return (
    <>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={1}
        justifyContent="space-between"
        alignItems={{ xs: 'stretch', sm: 'center' }}
        sx={{
          pt: 1,
          borderTop: '1px solid rgba(var(--mui-palette-dividerChannel) / 0.7)',
        }}
      >
        {order.addressSnapshot?.address ? (
          <Tooltip title={isCopied ? 'کپی شد!' : 'کپی آدرس تحویل'} placement="top">
            <Button
              variant="outlined"
              size="small"
              color={isCopied ? 'success' : 'inherit'}
              startIcon={isCopied ? <CheckRoundedIcon /> : <ContentCopyRoundedIcon />}
              onClick={() => onCopyAddress(order)}
              sx={{
                display: { xs: 'none', sm: 'inline-flex' },
                borderRadius: 999,
                borderColor: 'rgba(var(--mui-palette-dividerChannel) / 0.8)',
                color: isCopied ? 'var(--mui-palette-success-main)' : 'text.secondary',
                fontSize: 12,
              }}
            >
              {isCopied ? 'کپی شد' : 'کپی آدرس'}
            </Button>
          </Tooltip>
        ) : (
          <Box />
        )}

        <Stack direction="row" spacing={1} sx={{ width: { xs: '100%', sm: 'auto' } }}>
          {canReorder ? (
            <Button
              variant="contained"
              size="small"
              startIcon={<ReplayRoundedIcon />}
              onClick={() => onReorder(order)}
              sx={{ borderRadius: 1.5, flex: { xs: 1, sm: '0 0 auto' } }}
            >
              خرید مجدد
            </Button>
          ) : null}
          <Button
            variant="outlined"
            size="small"
            startIcon={<DownloadRoundedIcon />}
            onClick={() => onDownloadInvoice(order)}
            sx={{ borderRadius: 1.5, flex: { xs: 1, sm: '0 0 auto' } }}
          >
            دانلود فاکتور
          </Button>
        </Stack>
      </Stack>

      {order.reviewToken ? (
        <Box
          sx={{
            mt: 2,
            p: { xs: 2, md: 2.5 },
            borderRadius: 3,
            border: '1px dashed rgba(var(--mui-palette-primary-mainChannel) / 0.3)',
            background: 'rgba(var(--mui-palette-primary-mainChannel) / 0.04)',
          }}
        >
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={1.5}
            justifyContent="space-between"
            alignItems={{ xs: 'flex-start', sm: 'center' }}
          >
            <Stack spacing={0.5}>
              <Typography variant="subtitle1" fontWeight={700}>
                نظر شما درباره این خرید
              </Typography>
              <Typography variant="body2" color="text.secondary">
                برای ثبت نظر، مستقیم وارد فرم شوید. نیازی به کد پیامک نیست.
              </Typography>
              <Stack direction="row" spacing={1}>
                {order.reviewStatus === 'completed' ? (
                  <Chip label="ثبت شده" size="small" color="success" />
                ) : null}
                {order.reviewStatus === 'expired' ? (
                  <Chip label="منقضی شده" size="small" color="warning" />
                ) : null}
              </Stack>
            </Stack>
            <Button
              component={Link}
              href={`/review/${order.reviewToken}`}
              variant="outlined"
              size="small"
              disabled={order.reviewStatus === 'expired'}
            >
              {order.reviewStatus === 'completed' ? 'مشاهده نظر' : 'افزودن نظر'}
            </Button>
          </Stack>
        </Box>
      ) : null}
    </>
  );
}
