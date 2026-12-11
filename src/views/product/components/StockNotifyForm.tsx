'use client';

import { useState, type FormEvent } from 'react';
import axios from 'axios';
import { BellRing, CircleCheck } from 'lucide-react';

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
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
  const showFormatHint = touched && !isValidPhone && status !== 'error';

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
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
      <Alert className="border-success/30 bg-success/[0.06] text-foreground">
        <CircleCheck aria-hidden="true" className="text-success" />
        <AlertTitle>درخواست ثبت شد</AlertTitle>
        <AlertDescription>
          {kind === 'price_drop'
            ? 'ثبت شد. به‌محض رسیدن قیمت به محدوده درخواستی، با پیامک به شما اطلاع می‌دهیم.'
            : 'ثبت شد. به‌محض موجود شدن این محصول، با پیامک به شما اطلاع می‌دهیم.'}
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="w-full max-w-[360px]">
      <div className="flex flex-col gap-3">
        {enablePriceDrop ? (
          <div className="grid grid-cols-2 gap-2" role="group" aria-label="نوع اطلاع‌رسانی">
            <Button
              type="button"
              variant={kind === 'price_drop' ? 'secondary' : 'outline'}
              aria-pressed={kind === 'price_drop'}
              onClick={() => {
                setKind('price_drop');
                setStatus('idle');
                setMessage('');
              }}
              className="min-h-11 px-2 text-xs sm:text-sm"
            >
              اطلاع کاهش قیمت
            </Button>
            <Button
              type="button"
              variant={kind === 'stock' ? 'secondary' : 'outline'}
              aria-pressed={kind === 'stock'}
              onClick={() => {
                setKind('stock');
                setStatus('idle');
                setMessage('');
              }}
              className="min-h-11 px-2 text-xs sm:text-sm"
            >
              اطلاع موجودی
            </Button>
          </div>
        ) : null}

        <p className="text-sm leading-7 text-muted-foreground">
          {kind === 'price_drop'
            ? 'شمارهٔ موبایل و قیمت هدف را وارد کنید تا اگر قیمت کمتر شد خبرتان کنیم.'
            : 'شمارهٔ موبایلتان را وارد کنید تا هنگام موجود شدن خبرتان کنیم.'}
        </p>

        {kind === 'price_drop' ? (
          <div className="flex flex-col gap-2">
            <Label htmlFor="stock-notify-target-price">قیمت هدف به تومان</Label>
            <Input
              id="stock-notify-target-price"
              value={targetPrice}
              onChange={(event) => setTargetPrice(event.target.value)}
              placeholder="مثلاً ۳۹۹۰۰۰"
              inputMode="numeric"
              dir="ltr"
              aria-describedby="stock-notify-target-help"
            />
            <p id="stock-notify-target-help" className="text-xs text-muted-foreground">
              {currentPrice && currentPrice > 0
                ? 'قیمت فعلی: ' +
                  new Intl.NumberFormat('fa-IR').format(Math.floor(currentPrice)) +
                  ' تومان'
                : 'قیمت هدف را به تومان وارد کنید.'}
            </p>
          </div>
        ) : null}

        <div className="flex flex-col gap-2">
          <Label htmlFor="stock-notify-phone">شمارهٔ موبایل</Label>
          <Input
            id="stock-notify-phone"
            value={phone}
            onChange={(event) => {
              setPhone(event.target.value);
              if (status === 'error') setStatus('idle');
            }}
            placeholder="۰۹۱۲۱۲۳۴۵۶۷"
            inputMode="tel"
            autoComplete="tel"
            dir="ltr"
            className="text-center"
            aria-invalid={status === 'error' || showFormatHint}
            aria-describedby="stock-notify-phone-help"
          />
          <p
            id="stock-notify-phone-help"
            aria-live="polite"
            className={
              status === 'error' || showFormatHint
                ? 'text-xs text-destructive'
                : 'min-h-4 text-xs text-muted-foreground'
            }
          >
            {status === 'error'
              ? message
              : showFormatHint
                ? 'شمارهٔ موبایل معتبر نیست. نمونه: ۰۹۱۲۱۲۳۴۵۶۷'
                : ' '}
          </p>
        </div>

        <Button
          type="submit"
          disabled={status === 'submitting' || !isValidPhone || !isValidTargetPrice}
          className="min-h-11 font-bold"
        >
          <BellRing aria-hidden="true" className="size-4" />
          {status === 'submitting'
            ? 'در حال ثبت…'
            : kind === 'price_drop'
              ? 'اطلاع کاهش قیمت'
              : 'اطلاع موجود شد'}
        </Button>
      </div>
    </form>
  );
}
