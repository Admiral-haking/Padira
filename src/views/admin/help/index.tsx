'use client';

import Link from 'next/link';
import {
  BellRing,
  Boxes,
  CircleHelp,
  CreditCard,
  FolderTree,
  PackageCheck,
  ReceiptText,
  Settings2,
  ShieldCheck,
  Truck,
  type LucideIcon,
} from 'lucide-react';

import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';

type Guide = {
  title: string;
  href: string;
  icon: LucideIcon;
  items: string[];
};

const guides: Guide[] = [
  {
    title: 'محصولات و تنوع‌ها',
    href: '/admin/catalog/products',
    icon: PackageCheck,
    items: [
      'ثبت یا ویرایش کالای آماده',
      'مدیریت عکس، قیمت، بارکد و موجودی',
      'بررسی تنوع‌های فعال و ناموجود',
    ],
  },
  {
    title: 'سفارش‌ها و فاکتورها',
    href: '/admin/orders',
    icon: ReceiptText,
    items: ['مشاهده جزئیات فاکتور', 'تغییر وضعیت سفارش', 'ثبت کد رهگیری و مرحله ارسال'],
  },
  {
    title: 'مفاهیم موجودی',
    href: '/admin/help/inventory',
    icon: Boxes,
    items: [
      'معنی موجودی اصلی، رزرو و قابل فروش',
      'فرمول محاسبه و خطاهای رایج',
      'قفل فروش و آزادسازی پرداخت رهاشده',
    ],
  },
  {
    title: 'فلوهای اعلان',
    href: '/admin/notification-flows',
    icon: BellRing,
    items: [
      'مشاهده ارسال موفق/ناموفق',
      'ردیابی رویدادهای تأیید سفارش و رهگیری',
      'خروجی CSV برای بررسی تیمی',
    ],
  },
  {
    title: 'ارسال و حمل',
    href: '/admin/transport',
    icon: Truck,
    items: ['تعریف روش ارسال', 'تنظیم هزینه و محدوده', 'غیرفعال کردن روش‌های قدیمی'],
  },
  {
    title: 'تنظیمات سایت',
    href: '/admin/settings/site-info',
    icon: Settings2,
    items: ['ویرایش اطلاعات و لوگوی سایت', 'تنظیم اعلان‌های سفارش', 'کنترل تنظیمات عمومی فروشگاه'],
  },
  {
    title: 'تخفیف‌ها و پرداخت',
    href: '/admin/offers',
    icon: CreditCard,
    items: ['ساخت کد تخفیف', 'کنترل کیفیت پرداخت‌ها', 'بررسی وضعیت درگاه‌ها'],
  },
  {
    title: 'دسته‌بندی‌ها',
    href: '/admin/catalog/categories',
    icon: FolderTree,
    items: ['ساخت دسته جدید', 'ویرایش ساختار فروشگاه', 'اتصال کالاها به دسته درست'],
  },
  {
    title: 'امنیت و لاگ‌ها',
    href: '/admin/error-logs',
    icon: ShieldCheck,
    items: ['پیگیری خطاهای سیستم', 'فیلتر بر اساس منبع و شدت', 'بررسی رویدادهای حساس پنل'],
  },
];

const dailyChecklist = [
  'داشبورد را برای سفارش‌های جدید و پرداخت‌های امروز بررسی کنید.',
  'در سفارش‌ها، وضعیت سفارش‌های پرداخت‌شده را به مرحله آماده‌سازی منتقل کنید.',
  'در ریسک موجودی، کالاهای نزدیک به اتمام را قبل از فروش بررسی کنید.',
  'بعد از تغییر قیمت یا موجودی مهم، یک بار فهرست محصولات را به‌روزرسانی کنید.',
];

export default function AdminHelpView() {
  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6" dir="rtl">
      <div className="space-y-6">
        <header className="rounded-3xl bg-gradient-to-br from-primary via-primary/90 to-foreground p-6 text-primary-foreground shadow-sm sm:p-10">
          <div className="max-w-3xl space-y-3">
            <Badge
              variant="outline"
              className="border-primary-foreground/30 text-primary-foreground"
            >
              راهنمای داخلی مدیران پادیرا
            </Badge>
            <h1 className="text-3xl font-black tracking-tight sm:text-4xl">
              آموزش کار با پنل مدیریت
            </h1>
            <p className="text-sm leading-7 text-primary-foreground/80 sm:text-base">
              مسیرهای اصلی پنل برای کارهای روزانهٔ فروشگاه لوازم قنادی، سفارش‌ها، موجودی و محتوای
              فروشگاه را سریع پیدا کنید.
            </p>
          </div>
        </header>

        <Alert className="border-primary/20 bg-primary/5 text-foreground">
          پیشنهاد عملی: برای هر تغییر موجودی، ابتدا کالای آماده را در پنل محصولات اصلاح کنید و سپس
          وضعیت سفارش‌ها و ریسک موجودی را بررسی کنید.
        </Alert>

        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {guides.map((guide) => {
            const Icon = guide.icon;
            return (
              <Link
                key={guide.title}
                href={guide.href}
                className="group rounded-2xl border bg-card p-5 text-card-foreground shadow-sm transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <div className="space-y-4">
                  <div className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary transition group-hover:bg-primary group-hover:text-primary-foreground">
                    <Icon className="size-5" aria-hidden />
                  </div>
                  <div>
                    <h2 className="text-lg font-black">{guide.title}</h2>
                    <Separator className="my-3" />
                    <ul className="space-y-2 text-sm leading-6 text-muted-foreground">
                      {guide.items.map((item) => (
                        <li key={item} className="flex gap-2">
                          <span
                            className="mt-2 size-1.5 shrink-0 rounded-full bg-primary/60"
                            aria-hidden
                          />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </Link>
            );
          })}
        </section>

        <Card className="shadow-none">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CircleHelp className="size-5 text-primary" aria-hidden />
              چک‌لیست روزانه مدیر
            </CardTitle>
            <CardDescription>
              چند کار کوتاه برای حفظ نظم فروشگاه و آماده‌سازی سفارش‌ها.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ol className="grid gap-3 text-sm leading-7 text-muted-foreground sm:grid-cols-2">
              {dailyChecklist.map((item, index) => (
                <li key={item} className="flex gap-3 rounded-xl border bg-muted/30 p-3">
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-black text-primary-foreground">
                    {index + 1}
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
