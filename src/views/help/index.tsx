import {
  CircleHelp,
  CreditCard,
  LockKeyhole,
  PackageCheck,
  ReceiptText,
  Truck,
} from 'lucide-react';

import { Alert, AlertDescription } from '@/components/ui/alert';
import { Card, CardContent } from '@/components/ui/card';

const topics = [
  {
    title: 'انتخاب لوازم قنادی',
    body: 'در صفحهٔ محصول، تصویر، وزن یا اندازهٔ بسته و مشخصات لوازم قنادی را بررسی کنید و سپس آن را به سبد بیفزایید.',
    icon: PackageCheck,
  },
  {
    title: 'سبد و پرداخت',
    body: 'تعداد و اقلام سبد را کنترل کنید، نشانی و روش ارسال را انتخاب کنید و پرداخت را انجام دهید.',
    icon: CreditCard,
  },
  {
    title: 'پیگیری سفارش',
    body: 'از بخش سفارش‌ها، وضعیت پرداخت، آماده‌سازی، ارسال و کد رهگیری را دنبال کنید.',
    icon: ReceiptText,
  },
  {
    title: 'ارسال و تحویل',
    body: 'هزینه و زمان ارسال به نشانی و روش انتخابی بستگی دارد و پس از ثبت سفارش قابل پیگیری است.',
    icon: Truck,
  },
  {
    title: 'حساب کاربری',
    body: 'برای مشاهدهٔ سفارش‌ها و مدیریت اطلاعات، با شمارهٔ موبایل خود وارد حساب شوید.',
    icon: LockKeyhole,
  },
  {
    title: 'کمک سریع',
    body: 'اگر در هر مرحله پرسشی داشتید، دکمهٔ راهنمای صفحه را باز کنید؛ راهنما با همان صفحه هماهنگ است.',
    icon: CircleHelp,
  },
] as const;

export default function HelpView() {
  return (
    <main dir="rtl" className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:py-10">
      <div className="space-y-5">
        <header className="rounded-2xl border bg-card p-5 sm:p-8">
          <p className="mb-2 text-sm font-bold text-primary">پادیرا شاپ</p>
          <h1 className="text-2xl font-black sm:text-3xl">مرکز راهنمای فروشگاه</h1>
          <p className="mt-3 max-w-3xl text-sm leading-7 text-muted-foreground">
            راهنمای خرید لوازم قنادی، پرداخت، پیگیری سفارش و استفاده از امکانات فروشگاه.
          </p>
        </header>

        <Alert className="border-primary/20 bg-primary/[0.04] text-foreground">
          <CircleHelp aria-hidden="true" className="size-4 text-primary" />
          <AlertDescription className="leading-7 text-foreground">
            برای راهنمای مرحله‌ای، دکمهٔ راهنمای شناور را باز کنید. محتوای آن با صفحه‌ای که در آن
            هستید هماهنگ می‌شود.
          </AlertDescription>
        </Alert>

        <section aria-label="موضوع‌های راهنما" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {topics.map(({ title, body, icon: Icon }) => (
            <Card key={title} className="h-full shadow-none">
              <CardContent className="space-y-3 p-5">
                <div className="grid size-11 place-items-center rounded-xl bg-primary/10 text-primary">
                  <Icon aria-hidden="true" className="size-5" />
                </div>
                <h2 className="text-base font-extrabold">{title}</h2>
                <p className="text-sm leading-7 text-muted-foreground">{body}</p>
              </CardContent>
            </Card>
          ))}
        </section>
      </div>
    </main>
  );
}
