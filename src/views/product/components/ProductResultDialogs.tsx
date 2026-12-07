'use client';

import CheckCircleOutlineRoundedIcon from '@mui/icons-material/CheckCircleOutlineRounded';
import { Button, Dialog, DialogActions, DialogContent, Stack, Typography } from '@mui/material';
import Link from 'next/link';

type ProductResultDialogsProps = {
  showSuccess: boolean;
  onCloseSuccess: () => void;
};

export default function ProductResultDialogs({
  showSuccess,
  onCloseSuccess,
}: ProductResultDialogsProps) {
  return (
    <Dialog
      open={showSuccess}
      onClose={onCloseSuccess}
      aria-labelledby="add-to-cart-success-title"
      maxWidth={false}
      slotProps={{
        backdrop: {
          sx: {
            bgcolor: 'rgba(16,16,16,.34)',
          },
        },
        paper: {
          sx: {
            width: 'min(calc(100vw - 24px), 410px)',
            m: 1.5,
            borderRadius: 2,
            border: '1px solid',
            borderColor: 'divider',
            boxShadow: '0 12px 36px rgba(16,16,16,.16)',
            overflow: 'hidden',
            backgroundImage: 'none',
          },
        },
      }}
    >
      <DialogContent sx={{ py: 1.5 }}>
        <Stack gap={0.75} alignItems="center" textAlign="center">
          <CheckCircleOutlineRoundedIcon color="success" sx={{ fontSize: 48 }} />
          <Typography id="add-to-cart-success-title" variant="h6" fontWeight={700}>
            محصول به سبد خرید اضافه شد
          </Typography>
          <Typography variant="body2" color="text.secondary">
            می‌توانید خرید را ادامه دهید یا کالاهای سبد را بررسی کنید.
          </Typography>
        </Stack>
      </DialogContent>
      <DialogActions
        disableSpacing
        sx={{ p: 1.5, pt: 0, gap: 0.75, flexDirection: { xs: 'column-reverse', sm: 'row' } }}
      >
        <Button onClick={onCloseSuccess} variant="outlined" color="inherit" fullWidth>
          ادامه خرید
        </Button>
        <Button LinkComponent={Link} href="/cart" variant="contained" color="secondary" fullWidth>
          مشاهده سبد خرید
        </Button>
      </DialogActions>
    </Dialog>
  );
}
