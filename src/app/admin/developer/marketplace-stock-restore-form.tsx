'use client';

import { Alert, Chip, Paper, Stack, Typography } from '@mui/material';

export default function MarketplaceStockRestoreForm({ enabled }: { enabled: boolean }) {
  return (
    <Paper variant="outlined" sx={{ p: { xs: 1.5, sm: 2 }, borderRadius: 2 }}>
      <Stack spacing={1.25}>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems={{ sm: 'center' }}>
          <Typography variant="subtitle1" fontWeight={800}>
            مشاهدهٔ اختلاف موجودی مارکت‌پلیس
          </Typography>
          <Chip
            size="small"
            color="info"
            label={enabled ? 'فقط مشاهده؛ تنظیم قدیمی نادیده گرفته می‌شود' : 'فقط مشاهده'}
          />
        </Stack>
        <Alert severity="info" role="status">
          بازگردانی خودکار موجودی دیجی‌کالا عمداً غیرفعال است. اگر قیمت یا موجودی مقصد با سایت
          اختلاف داشته باشد، فقط در لاگ و بخش تنوع‌ها گزارش می‌شود و بدون اقدام صریح اپراتور تغییر
          نمی‌کند.
        </Alert>
        <Typography variant="caption" color="text.secondary" sx={{ lineHeight: 1.9 }}>
          مقدارهای مورد انتظار و مشاهده‌شده را بررسی کنید. repair دستی باید با نگاشت یکتا، تأیید
          اپراتور و read-back معتبر انجام شود؛ timeout یا پاسخ ناقص مجوز اصلاح نیست.
        </Typography>
      </Stack>
    </Paper>
  );
}
