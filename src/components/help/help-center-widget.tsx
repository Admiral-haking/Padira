'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import {
  Fab,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Stack,
  Typography,
  LinearProgress,
  IconButton,
  Tooltip,
  Box,
} from '@mui/material';
import { HelpOutlineRounded, CloseRounded, RestartAltRounded } from '@mui/icons-material';

type Step = { title: string; body: string; target?: string };
const STORAGE_PREFIX = 'site-help-tour-v2:';
export function stepsFor(pathname: string): Step[] {
  if (pathname.startsWith('/admin/digikala'))
    return [
      {
        title: 'انتخاب پنل‌ها',
        body: 'پنل مبدأ و یک یا چند پنل مقصد را انتخاب کنید؛ انتخاب چند مقصد برای انتقال گروهی پشتیبانی می‌شود.',
        target: '[role="tablist"]',
      },
      {
        title: 'انتقال مرحله‌ای',
        body: 'ابتدا کالاها و واریانت‌ها را انتخاب و انتقال را اجرا کنید. نتیجه هر پنل و هر ردیف جداگانه ثبت می‌شود.',
        target: 'main',
      },
      {
        title: 'بررسی نتیجه',
        body: 'موفق، ناموفق و نیازمند بررسی را از روی وضعیت هر ردیف پیگیری کنید؛ نتیجه موفق فقط پس از تأیید پاسخ مقصد نمایش داده می‌شود.',
        target: 'main',
      },
    ];
  if (pathname.startsWith('/admin/inventory'))
    return [
      {
        title: 'موجودی واقعی',
        body: 'موجودی هر کالا و واریانت را در جدول بررسی کنید؛ اعداد بین پنل‌ها ممکن است متفاوت باشند.',
        target: 'main',
      },
      {
        title: 'اصلاح گروهی',
        body: 'ردیف‌های لازم را انتخاب کنید و عملیات را اجرا کنید؛ خطای هر ردیف جداگانه قابل مشاهده است.',
        target: 'main',
      },
      {
        title: 'پیگیری اختلاف',
        body: 'ردیف‌های اختلاف‌دار را تا refresh دستی نگه دارید تا مسیر اصلاح قابل پیگیری باشد.',
        target: 'main',
      },
    ];
  if (pathname.startsWith('/admin/orders'))
    return [
      {
        title: 'فهرست سفارش‌ها',
        body: 'با وضعیت، بازه زمانی و جست‌وجو سفارش موردنظر را پیدا کنید.',
        target: 'main',
      },
      {
        title: 'بررسی جزئیات',
        body: 'اقلام، پرداخت، آدرس و وضعیت ارسال را قبل از تغییر بررسی کنید.',
        target: 'main',
      },
      {
        title: 'ثبت تغییرات',
        body: 'هر تغییر وضعیت را ثبت و نتیجه همگام‌سازی با بازارها را از پیام همان عملیات پیگیری کنید.',
        target: 'main',
      },
    ];
  if (
    pathname.startsWith('/admin/catalog/products') ||
    pathname.startsWith('/admin/catalog/variants')
  )
    return [
      {
        title: 'یافتن کالا',
        body: 'با نام، کد یا وضعیت کالا فهرست را محدود کنید.',
        target: 'main',
      },
      {
        title: 'ویرایش کنترل‌شده',
        body: 'مشخصات پایه، قیمت، موجودی و واریانت‌ها را جداگانه بررسی کنید.',
        target: 'main',
      },
      {
        title: 'ذخیره و بررسی',
        body: 'پس از ذخیره پیام موفق یا خطا را بخوانید و در صورت نیاز همان ردیف را دوباره بررسی کنید.',
        target: 'main',
      },
    ];
  if (
    pathname.startsWith('/admin/marketplace') ||
    pathname.startsWith('/admin/basalaam') ||
    pathname.startsWith('/admin/snapp')
  )
    return [
      {
        title: 'انتخاب بازار و پنل',
        body: 'پنل درست را انتخاب کنید؛ اطلاعات فروشنده و کدها بین پنل‌ها مستقل هستند.',
        target: 'main',
      },
      {
        title: 'همگام‌سازی',
        body: 'عملیات را اجرا کنید و فقط پاسخ تأییدشده مقصد را موفق در نظر بگیرید.',
        target: 'main',
      },
      {
        title: 'رفع اختلاف',
        body: 'ردیف‌های خطادار را باز کنید، علت را بررسی و بعد از اصلاح دوباره اجرا کنید.',
        target: 'main',
      },
    ];
  if (pathname.startsWith('/admin/wms'))
    return [
      {
        title: 'مکان و کالا',
        body: 'ابتدا انبار، مکان و واریانت را مشخص کنید تا عملیات روی موجودی درست اعمال شود.',
        target: 'main',
      },
      {
        title: 'ورود و جابه‌جایی',
        body: 'دریافت، انتقال و برداشت را با مقدار و مقصد صحیح ثبت کنید.',
        target: 'main',
      },
      {
        title: 'کنترل نهایی',
        body: 'تاریخچه حرکت و موجودی مکان را بعد از عملیات بررسی کنید.',
        target: 'main',
      },
    ];
  if (pathname.startsWith('/admin/transport'))
    return [
      { title: 'تنظیم روش ارسال', body: 'روش ارسال، محدوده و هزینه را مشخص کنید.', target: 'main' },
      {
        title: 'ویرایش یا ایجاد',
        body: 'فرم را کامل کنید و وضعیت فعال بودن روش را بررسی کنید.',
        target: 'main',
      },
      {
        title: 'آزمون نتیجه',
        body: 'پس از ذخیره، پیش‌نمایش هزینه و انتخاب آن در سبد خرید را کنترل کنید.',
        target: 'main',
      },
    ];
  if (pathname.startsWith('/admin/users'))
    return [
      { title: 'یافتن کاربر', body: 'با نام، شماره یا نقش کاربر جست‌وجو کنید.', target: 'main' },
      {
        title: 'سطح دسترسی',
        body: 'نقش و دسترسی را فقط مطابق مسئولیت کاربر تغییر دهید.',
        target: 'main',
      },
      {
        title: 'ذخیره امن',
        body: 'پس از ذخیره، وضعیت فعال بودن و دسترسی نهایی را بررسی کنید.',
        target: 'main',
      },
    ];
  if (
    pathname.startsWith('/admin/media') ||
    pathname.startsWith('/admin/pages') ||
    pathname.startsWith('/admin/blog')
  )
    return [
      {
        title: 'انتخاب محتوا',
        body: 'از جست‌وجو و فیلتر برای پیدا کردن محتوا یا رسانه استفاده کنید.',
        target: 'main',
      },
      {
        title: 'ویرایش',
        body: 'محتوا، تصویر و وضعیت انتشار را بررسی و سپس ذخیره کنید.',
        target: 'main',
      },
      {
        title: 'پیش‌نمایش',
        body: 'قبل از انتشار، نمایش نهایی را بررسی کنید و سپس عملیات انتشار را انجام دهید.',
        target: 'main',
      },
    ];
  if (
    pathname.startsWith('/admin/sales-reports') ||
    pathname.startsWith('/admin/accounting') ||
    pathname.startsWith('/admin/payment-quality')
  )
    return [
      { title: 'انتخاب بازه', body: 'بازه زمانی و فیلترهای گزارش را تعیین کنید.', target: 'main' },
      {
        title: 'خواندن شاخص‌ها',
        body: 'مقادیر خلاصه را با جدول جزئیات همان بازه تطبیق دهید.',
        target: 'main',
      },
      {
        title: 'اقدام بعدی',
        body: 'برای بررسی مورد خاص، از لینک جزئیات یا خروجی گزارش استفاده کنید.',
        target: 'main',
      },
    ];
  if (pathname.startsWith('/search'))
    return [
      {
        title: 'جست‌وجوی دقیق',
        body: 'نام، کد یا عبارت کوتاه کالا را وارد کنید و سپس نتایج را بررسی کنید.',
        target: 'main',
      },
      {
        title: 'فیلتر و مقایسه',
        body: 'از فیلترها برای محدود کردن نتایج و مقایسه کالاها استفاده کنید.',
        target: 'main',
      },
      {
        title: 'پاک‌سازی',
        body: 'برای شروع جست‌وجوی جدید، فیلترهای قبلی را پاک کنید.',
        target: 'main',
      },
    ];
  if (pathname.startsWith('/admin/notification-flows') || pathname.startsWith('/admin/error-logs'))
    return [
      {
        title: 'فیلتر و انتخاب رخداد',
        body: 'فلو، منبع، شدت و بازه زمانی را برای پیدا کردن رخداد درست انتخاب کنید.',
        target: 'main',
      },
      {
        title: 'بررسی جزئیات',
        body: 'پیام، زمان، شناسه درخواست و وضعیت ارسال را قبل از اقدام بررسی کنید.',
        target: 'main',
      },
      {
        title: 'رفع و پیگیری',
        body: 'پس از اصلاح علت، همان روند را دوباره اجرا و نتیجه را کنترل کنید.',
        target: 'main',
      },
    ];
  if (pathname.startsWith('/admin/settings'))
    return [
      {
        title: 'انتخاب تنظیمات',
        body: 'بخش درست تنظیمات را انتخاب کنید؛ تغییرات هر بخش اثر جداگانه دارد.',
        target: 'main',
      },
      {
        title: 'ذخیره و کنترل',
        body: 'مقدار جدید را ذخیره و نمایش یا رفتار همان قابلیت را بررسی کنید.',
        target: 'main',
      },
      {
        title: 'بازگشت امن',
        body: 'اگر نتیجه مناسب نبود، مقدار قبلی را برگردانید و دوباره کنترل کنید.',
        target: 'main',
      },
    ];
  if (pathname.startsWith('/admin/seo') || pathname.startsWith('/admin/tapin'))
    return [
      {
        title: 'انتخاب مورد',
        body: 'صفحه، شاخص، فروشگاه یا رکورد موردنظر را از فیلترها انتخاب کنید.',
        target: 'main',
      },
      {
        title: 'اجرای عملیات',
        body: 'پیشنهاد یا عملیات را بررسی و فقط تغییر قابل تأیید را اعمال کنید.',
        target: 'main',
      },
      {
        title: 'کنترل خروجی',
        body: 'نتیجه نهایی و خطاهای هر ردیف را دوباره بررسی کنید.',
        target: 'main',
      },
    ];
  if (pathname.startsWith('/admin/brand') || pathname.startsWith('/admin/catalog/categories'))
    return [
      {
        title: 'ساختار کاتالوگ',
        body: 'برند یا دسته‌بندی را پیدا کنید و قبل از تغییر، وابستگی کالاها را بررسی کنید.',
        target: 'main',
      },
      {
        title: 'ایجاد یا ویرایش',
        body: 'نام، ترتیب و وضعیت نمایش را کامل کنید و سپس ذخیره کنید.',
        target: 'main',
      },
      {
        title: 'کنترل نمایش',
        body: 'نمایش کالاها در دسته یا برند را بعد از ذخیره بررسی کنید.',
        target: 'main',
      },
    ];
  if (pathname.startsWith('/admin/bale'))
    return [
      { title: 'اتصال بله', body: 'وضعیت وبهوک و اتصال ربات را بررسی کنید.', target: 'main' },
      {
        title: 'ارسال اعلان',
        body: 'مخاطب و متن پیام را کنترل و سپس ارسال آزمایشی یا واقعی را انجام دهید.',
        target: 'main',
      },
      {
        title: 'بررسی لاگ',
        body: 'نتیجه ارسال و خطاهای احتمالی را از لاگ همان عملیات پیگیری کنید.',
        target: 'main',
      },
    ];
  if (pathname.startsWith('/admin/holoo'))
    return [
      {
        title: 'اتصال و نگاشت',
        body: 'اتصال هلو و نگاشت پنل، طرف‌حساب و گروه کالا را بررسی کنید.',
        target: 'main',
      },
      {
        title: 'ارسال سند',
        body: 'سند یا فاکتور را انتخاب و قبل از ارسال اطلاعات آن را کنترل کنید.',
        target: 'main',
      },
      {
        title: 'پیگیری نتیجه',
        body: 'وضعیت ارسال‌شده، خطا و امکان ارسال مجدد را بررسی کنید.',
        target: 'main',
      },
    ];
  if (pathname.startsWith('/admin'))
    return [
      {
        title: 'منوی مدیریت',
        body: 'از منوی مدیریت برای رفتن به سفارش‌ها، کالاها، موجودی و گزارش‌ها استفاده کنید.',
      },
      {
        title: 'عملیات مرحله‌ای',
        body: 'ابتدا کالا یا ردیف‌ها را انتخاب کنید، سپس عملیات را اجرا و نتیجه‌ی هر ردیف را بررسی کنید.',
      },
      {
        title: 'راهنما و بازگشت',
        body: 'برای توضیح همین بخش، دوباره روی علامت سؤال شناور بزنید یا از منوی «آموزش پنل» استفاده کنید.',
      },
    ];
  if (pathname.startsWith('/product/'))
    return [
      {
        title: 'بررسی کالا',
        body: 'تصاویر، مشخصات و تنوع‌ها را بررسی کنید و برای انتخاب دقیق‌تر از راهنمای سایز کمک بگیرید.',
      },
      {
        title: 'انتخاب تنوع',
        body: 'قبل از افزودن به سبد، رنگ و سایز را انتخاب کنید؛ موجودی هر تنوع جداگانه نمایش داده می‌شود.',
      },
      {
        title: 'سبد و پیگیری',
        body: 'پس از افزودن کالا، از سبد خرید برای اصلاح تعداد و تکمیل سفارش استفاده کنید.',
      },
    ];
  if (pathname.startsWith('/orders') || pathname.startsWith('/cart'))
    return [
      { title: 'بررسی سفارش', body: 'اقلام، مبلغ و آدرس را پیش از پرداخت بررسی کنید.' },
      { title: 'پرداخت', body: 'پس از پرداخت، وضعیت سفارش از همین بخش قابل پیگیری است.' },
      {
        title: 'پشتیبانی',
        body: 'اگر وضعیت سفارش تغییر نکرد، شماره سفارش را برای پشتیبانی آماده کنید.',
      },
    ];
  return [
    {
      title: 'به فروشگاه خوش آمدید',
      body: 'از منوی اصلی برای دسته‌بندی‌ها و جست‌وجو برای پیدا کردن کالا استفاده کنید.',
    },
    {
      title: 'راهنمای شناور',
      body: 'هر زمان سؤال داشتید، علامت سؤال پایین صفحه را باز کنید؛ راهنما با توجه به همین صفحه نمایش داده می‌شود.',
    },
    {
      title: 'شروع سریع',
      body: 'می‌توانید آموزش را رد کنید و بعداً با گزینه‌ی «مرور آموزش» دوباره آن را ببینید.',
    },
  ];
}
export default function HelpCenterWidget() {
  return null;
}

function DisabledHelpCenterWidget() {
  const pathname = usePathname() || '/';
  const steps = useMemo(() => stepsFor(pathname), [pathname]);
  const storageKey = `${STORAGE_PREFIX}${pathname}`;
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.key === '?' &&
        !['INPUT', 'TEXTAREA'].includes((event.target as HTMLElement)?.tagName)
      )
        setOpen(true);
    };
    window.addEventListener('keydown', onKeyDown);
    const onHelpRequest = () => {
      setIndex(0);
      setOpen(true);
    };
    window.addEventListener('site-help:open', onHelpRequest);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('site-help:open', onHelpRequest);
    };
  }, []);
  const step = steps[index] ?? steps[0];
  useEffect(() => {
    if (!open || !step?.target) return;
    const element = document.querySelector(step.target) as HTMLElement | null;
    if (!element) return;
    element.scrollIntoView({ behavior: 'smooth', block: 'center' });
    const previous = element.style.outline;
    element.style.outline = '3px solid #1976d2';
    element.style.outlineOffset = '4px';
    return () => {
      element.style.outline = previous;
      element.style.outlineOffset = '';
    };
  }, [open, step]);

  useEffect(() => {
    const root = document.querySelector('main');
    if (!root) return;
    const injected: HTMLButtonElement[] = [];
    const bindHeadings = () => {
      root.querySelectorAll<HTMLElement>('h1, h2, h3').forEach((heading) => {
        if (heading.dataset.helpBound === 'true' || heading.closest('[role="dialog"]')) return;
        if (heading.parentElement?.querySelector('button[aria-label^="راهنمای"]')) {
          heading.dataset.helpBound = 'true';
          return;
        }
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = '?';
        button.setAttribute('aria-label', `راهنمای ${heading.textContent?.trim() || 'این بخش'}`);
        button.title = 'راهنمای این بخش';
        Object.assign(button.style, {
          marginInlineStart: '6px',
          width: '22px',
          height: '22px',
          border: '1px solid currentColor',
          borderRadius: '50%',
          background: 'transparent',
          color: 'inherit',
          cursor: 'pointer',
          verticalAlign: 'middle',
          fontSize: '13px',
          lineHeight: '18px',
        });
        button.addEventListener('click', () =>
          window.dispatchEvent(new CustomEvent('site-help:open')),
        );
        heading.append(button);
        heading.dataset.helpBound = 'true';
        injected.push(button);
      });
    };
    bindHeadings();
    const observer = new MutationObserver(bindHeadings);
    observer.observe(root, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
      injected.forEach((button) => {
        const heading = button.parentElement;
        button.remove();
        if (heading) delete heading.dataset.helpBound;
      });
    };
  }, [pathname]);
  useEffect(() => {
    if (!localStorage.getItem(storageKey)) {
      setIndex(0);
      setOpen(true);
    }
  }, [storageKey]);
  const finish = () => {
    localStorage.setItem(storageKey, 'seen');
    setOpen(false);
    setIndex(0);
  };
  const reset = () => {
    localStorage.removeItem(storageKey);
    setIndex(0);
    setOpen(true);
  };
  return (
    <>
      <Tooltip title="راهنمای این صفحه">
        <Fab
          size="medium"
          color="primary"
          aria-label="راهنمای این صفحه"
          onClick={() => setOpen(true)}
          sx={{
            position: 'fixed',
            zIndex: 1300,
            insetInlineEnd: 18,
            bottom: { xs: 78, md: 20 },
            boxShadow: 4,
          }}
        >
          <HelpOutlineRounded />
        </Fab>
      </Tooltip>
      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1, pr: 6 }}>
          <HelpOutlineRounded color="primary" /> راهنمای مرحله‌ای
          <IconButton
            aria-label="بستن"
            onClick={() => setOpen(false)}
            sx={{ position: 'absolute', insetInlineEnd: 8, top: 8 }}
          >
            <CloseRounded />
          </IconButton>
        </DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2}>
            <Box>
              <LinearProgress variant="determinate" value={((index + 1) / steps.length) * 100} />
              <Typography variant="caption" color="text.secondary">
                مرحله {index + 1} از {steps.length}
              </Typography>
            </Box>
            <Typography variant="h6">{step.title}</Typography>
            <Typography color="text.secondary" sx={{ lineHeight: 2 }}>
              {step.body}
            </Typography>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ justifyContent: 'space-between', px: 2 }}>
          <Button size="small" startIcon={<RestartAltRounded />} onClick={reset}>
            مرور آموزش
          </Button>
          {pathname.startsWith('/admin') && (
            <Button size="small" href={pathname.startsWith('/admin') ? '/admin/help' : '/help'}>
              مرکز آموزش
            </Button>
          )}
          <Stack direction="row" gap={1}>
            <Button onClick={finish}>بستن</Button>
            {index < steps.length - 1 ? (
              <Button variant="contained" onClick={() => setIndex((v) => v + 1)}>
                مرحله بعد
              </Button>
            ) : (
              <Button variant="contained" onClick={finish}>
                تمام شد
              </Button>
            )}
          </Stack>
        </DialogActions>
      </Dialog>
    </>
  );
}
