'use client';

import { useState } from 'react';
import axios from 'axios';
import { Alert, Box, Button, Stack, Tab, Tabs, TextField, Typography } from '@mui/material';
import NotificationsActiveOutlinedIcon from '@mui/icons-material/NotificationsActiveOutlined';
import { normalizeIranMobile } from '@/utils/iran-mobile';

type StockNotifyFormProps = {
  productId: string;
  productSlug: string;
  productTitle?: string;
  variantId?: string;
  currentPrice?: number;
  enablePriceDrop?: boolean;
};

type Status = 'idle' | 'submitting' | 'success' | 'error';

export default function StockNotifyForm({
  productId,
  productSlug,
  productTitle,
  variantId,
  currentPrice,
  enablePriceDrop = false,
}: StockNotifyFormProps) {
  const [kind, setKind] = useState<'stock' | 'price_drop'>(
    enablePriceDrop ? 'price_drop' : 'stock',
  );
  const [phone, setPhone] = useState('');
  const [targetPrice, setTargetPrice] = useState(
    currentPrice && currentPrice > 0 ? String(Math.max(0, Math.floor(currentPrice))) : '',
  );
  const [status, setStatus] = useState<Status>('idle');
  const [message, setMessage] = useState('');

  const touched = phone.trim().length > 0;
  const isValidPhone = normalizeIranMobile(phone) !== null;
  const parsedTargetPrice = Math.max(0, Math.floor(Number(targetPrice) || 0));
  const isValidTargetPrice = kind === 'stock' || parsedTargetPrice > 0;
  // Show the format hint only once the user has typed something invalid.
  const showFormatHint = touched && !isValidPhone && status !== 'error';

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (status === 'submitting' || !isValidPhone || !isValidTargetPrice) return;
    setStatus('submitting');
    setMessage('');

    try {
      await axios.post('/api/stock-notifications', {
        kind,
        productId,
        productSlug,
        productTitle,
        variantId,
        phone,
        targetPrice: kind === 'price_drop' ? parsedTargetPrice : undefined,
        currentPrice: currentPrice ?? undefined,
      });
      setStatus('success');
      setPhone('');
    } catch (error) {
      if (axios.isAxiosError(error)) {
        const responseStatus = error.response?.status;
        const reason = (error.response?.data as { error?: string } | undefined)?.error;
        if (responseStatus === 429) {
          setMessage('تعداد درخواست‌ها زیاد است؛ کمی بعد دوباره تلاش کنید.');
        } else if (reason === 'invalid_phone') {
          setMessage('شمارهٔ موبایل معتبر نیست. نمونه: ۰۹۱۲۱۲۳۴۵۶۷');
        } else {
          setMessage('ثبت نشد؛ لطفاً دوباره تلاش کنید.');
        }
      } else {
        setMessage('خطای ارتباط؛ لطفاً دوباره تلاش کنید.');
      }
      setStatus('error');
    }
  }

  if (status === 'success') {
    return (
      <Alert severity="success" sx={{ borderRadius: 1 }}>
        {kind === 'price_drop'
          ? 'ثبت شد. به‌محض رسیدن قیمت به محدوده درخواستی، با پیامک به شما اطلاع می‌دهیم.'
          : 'ثبت شد. به‌محض موجود شدن این محصول، با پیامک به شما اطلاع می‌دهیم.'}
      </Alert>
    );
  }

  return (
    <Box component="form" onSubmit={handleSubmit} sx={{ width: '100%', maxWidth: 360 }}>
      <Stack spacing={1.25}>
        {enablePriceDrop && (
          <Tabs
            value={kind}
            onChange={(_, value) => {
              setKind(value);
              setStatus('idle');
              setMessage('');
            }}
            variant="fullWidth"
            sx={{ minHeight: 40 }}
          >
            <Tab value="price_drop" label="اطلاع کاهش قیمت" />
            <Tab value="stock" label="اطلاع موجودی" />
          </Tabs>
        )}
        <Typography variant="body2" color="text.secondary">
          {kind === 'price_drop'
            ? 'شمارهٔ موبایل و قیمت هدف را وارد کنید تا اگر قیمت کمتر شد خبرتان کنیم.'
            : 'شمارهٔ موبایلتان را وارد کنید تا هنگام موجود شدن خبرتان کنیم.'}
        </Typography>
        {kind === 'price_drop' && (
          <TextField
            value={targetPrice}
            onChange={(event) => setTargetPrice(event.target.value)}
            placeholder="مثلاً ۳۹۹۰۰۰"
            size="small"
            fullWidth
            inputMode="numeric"
            dir="ltr"
            helperText={
              currentPrice && currentPrice > 0
                ? `قیمت فعلی: ${new Intl.NumberFormat('fa-IR').format(Math.floor(currentPrice))} تومان`
                : 'قیمت هدف را به تومان وارد کنید.'
            }
          />
        )}
        <TextField
          value={phone}
          onChange={(event) => {
            setPhone(event.target.value);
            if (status === 'error') setStatus('idle');
          }}
          placeholder="۰۹۱۲۱۲۳۴۵۶۷"
          size="small"
          fullWidth
          inputMode="tel"
          autoComplete="tel"
          dir="ltr"
          error={status === 'error' || showFormatHint}
          helperText={
            status === 'error'
              ? message
              : showFormatHint
                ? 'شمارهٔ موبایل معتبر نیست. نمونه: ۰۹۱۲۱۲۳۴۵۶۷'
                : ' '
          }
          slotProps={{ htmlInput: { style: { textAlign: 'center' } } }}
        />
        <Button
          type="submit"
          variant="contained"
          color="secondary"
          startIcon={<NotificationsActiveOutlinedIcon />}
          disabled={status === 'submitting' || !isValidPhone || !isValidTargetPrice}
          sx={{ borderRadius: 1, fontWeight: 700 }}
        >
          {status === 'submitting'
            ? 'در حال ثبت…'
            : kind === 'price_drop'
              ? 'اطلاع کاهش قیمت'
              : 'اطلاع موجود شد'}
        </Button>
      </Stack>
    </Box>
  );
}
