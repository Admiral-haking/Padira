import {
  BadgeCheck,
  Clock3,
  CreditCard,
  Headset,
  RotateCcw,
  Truck,
  WalletCards,
  type LucideIcon,
} from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { TOROB_STORE_PROFILE } from '@/content/torob-store-profile';

export type StorePolicyKind = 'payment' | 'shipping' | 'returns';

type PolicyItem = {
  title: string;
  body: string;
  icon: LucideIcon;
};

const CONTENT: Record<StorePolicyKind, { eyebrow: string; title: string; lead: string }> = {
  payment: {
    eyebrow: 'پرداخت امن و شفاف',
    title: 'روش‌های پرداخت پادیرا',
    lead: 'روش‌های پرداخت فعال و نتیجهٔ درگاه پیش از نهایی‌کردن سفارش برای شما روشن است.',
  },
  shipping: {
    eyebrow: 'ارسال از پادیرا',
    title: 'شرایط ارسال و تحویل کالا',
    lead: 'روش ارسال و هزینهٔ آن قبل از ثبت سفارش نمایش داده می‌شود و وضعیت سفارش از حساب کاربری قابل پیگیری است.',
  },
  returns: {
    eyebrow: 'خرید با خیال راحت',
    title: 'تست، تعویض و مرجوعی کالا',
    lead: 'در صورت مغایرت یا ایراد، ابتدا با پشتیبانی هماهنگ کنید تا مسیر بررسی و بازگشت روشن باشد.',
  },
};

const ITEMS: Record<StorePolicyKind, PolicyItem[]> = {
  payment: [
    {
      title: 'درگاه‌های اعتباری',
      body: 'ترب‌پی، اسنپ‌پی، دیجی‌پی، باجت و ازکی‌وام در صورت فعال‌بودن برای سفارش نمایش داده می‌شوند.',
      icon: WalletCards,
    },
    {
      title: 'پرداخت مستقیم',
      body: 'پرداخت آنلاین از مسیر درگاه مستقیم فروشگاه انجام می‌شود و نتیجهٔ آن به سفارش شما برمی‌گردد.',
      icon: CreditCard,
    },
    {
      title: 'پیگیری نتیجه',
      body: 'بعد از پرداخت، وضعیت سفارش را از بخش سفارش‌ها بررسی کنید. در صورت کسر وجه و نهایی‌نشدن سفارش، با پشتیبانی تماس بگیرید.',
      icon: Headset,
    },
  ],
  shipping: [
    {
      title: 'ارسال با پست',
      body: 'روش اصلی ارسال فروشگاه پست است و کد رهگیری پس از ثبت مرسوله در سفارش نمایش داده می‌شود.',
      icon: Truck,
    },
    {
      title: 'هزینهٔ ارسال',
      body: `هزینهٔ پستی ثابت ${TOROB_STORE_PROFILE.fixedShippingToman.toLocaleString('fa-IR')} تومان است؛ مبلغ نهایی سبد خرید و سفارش ملاک است.`,
      icon: BadgeCheck,
    },
    {
      title: 'تحویل فوری در مشهد',
      body: 'برای محدوده‌های مشمول شهر مشهد، تحویل فوری ممکن است فعال باشد؛ محدوده و زمان هنگام ثبت سفارش مشخص می‌شود.',
      icon: Clock3,
    },
  ],
  returns: [
    {
      title: `مهلت بررسی ${TOROB_STORE_PROFILE.returnWindowDays} روزه`,
      body: 'پس از تحویل، کالا را در مهلت اعلام‌شده بررسی کنید و در صورت مغایرت یا ایراد درخواست خود را ثبت کنید.',
      icon: RotateCcw,
    },
    {
      title: 'شرایط پذیرش',
      body: 'کالا باید استفاده‌نشده و همراه بسته‌بندی و متعلقات اصلی باشد؛ ایراد یا مغایرت جداگانه بررسی می‌شود.',
      icon: BadgeCheck,
    },
    {
      title: 'هماهنگی با پشتیبانی',
      body: 'پیش از ارسال کالا برای تعویض یا مرجوعی، شماره سفارش و شرح مشکل را برای پشتیبانی ارسال کنید.',
      icon: Headset,
    },
  ],
};

export default function StorePolicyView({ kind }: { kind: StorePolicyKind }) {
  const content = CONTENT[kind];

  return (
    <main dir="rtl" className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:py-10">
      <article className="space-y-5">
        <header className="relative isolate overflow-hidden rounded-3xl bg-primary p-6 text-primary-foreground sm:p-9">
          <div aria-hidden="true" className="absolute -end-10 -top-20 -z-10 size-64 rounded-full bg-white/10 blur-2xl" />
          <div className="max-w-3xl space-y-3">
            <p className="text-sm font-bold text-primary-foreground/75">{content.eyebrow}</p>
            <h1 className="text-2xl font-black sm:text-3xl">{content.title}</h1>
            <p className="text-sm leading-7 text-primary-foreground/85 sm:text-base">
              {content.lead}
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <Badge variant="outline" className="border-primary-foreground/30 bg-white/10 text-primary-foreground">
                <BadgeCheck aria-hidden="true" /> اطلاعات شفاف پیش از خرید
              </Badge>
              {kind === 'shipping' ? (
                <Badge variant="outline" className="border-primary-foreground/30 bg-white/10 text-primary-foreground">
                  <Truck aria-hidden="true" /> ارسال با پست
                </Badge>
              ) : null}
            </div>
          </div>
        </header>

        <section aria-label="جزئیات شرایط فروشگاه" className="grid gap-3 md:grid-cols-3">
          {ITEMS[kind].map(({ title, body, icon: Icon }) => (
            <Card key={title} className="h-full shadow-none">
              <CardContent className="space-y-3 p-5">
                <div className="grid size-11 place-items-center rounded-xl bg-secondary/15 text-secondary-foreground">
                  <Icon aria-hidden="true" className="size-5" />
                </div>
                <h2 className="text-base font-extrabold">{title}</h2>
                <p className="text-sm leading-7 text-muted-foreground">{body}</p>
              </CardContent>
            </Card>
          ))}
        </section>

        {kind === 'payment' ? (
          <Card className="shadow-none">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg font-extrabold">روش‌های قابل ارائه</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              {TOROB_STORE_PROFILE.paymentMethods.map((method) => (
                <Badge key={method} variant="outline" className="px-3 py-1 text-sm font-medium">
                  {method}
                </Badge>
              ))}
            </CardContent>
          </Card>
        ) : null}

        {kind === 'shipping' ? (
          <Card className="shadow-none">
            <CardHeader className="pb-2">
              <CardTitle className="text-lg font-extrabold">خلاصهٔ شرایط ارسال</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1">
              <div className="flex flex-col justify-between gap-1 py-3 sm:flex-row sm:items-center">
                <span className="text-sm text-muted-foreground">هزینهٔ ثابت پستی</span>
                <strong className="text-sm">
                  {TOROB_STORE_PROFILE.fixedShippingToman.toLocaleString('fa-IR')} تومان
                </strong>
              </div>
              <Separator />
              <div className="flex flex-col justify-between gap-1 py-3 sm:flex-row sm:items-center">
                <span className="text-sm text-muted-foreground">امکان ارسال رایگان</span>
                <strong className="text-sm">
                  {TOROB_STORE_PROFILE.freeShippingAvailable
                    ? 'در صورت فعال‌بودن برای سفارش'
                    : 'ندارد'}
                </strong>
              </div>
            </CardContent>
          </Card>
        ) : null}
      </article>
    </main>
  );
}
