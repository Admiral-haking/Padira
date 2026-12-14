'use client';

import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';

export default function MarketplaceStockRestoreForm({ enabled }: { enabled: boolean }) {
  return (
    <Card className="gap-0 rounded-xl py-0 shadow-none">
      <CardContent className="space-y-3 p-4 sm:p-5">
        <div className="flex flex-col items-start gap-2 sm:flex-row sm:items-center">
          <h3 className="font-extrabold">مشاهدهٔ اختلاف موجودی مارکت‌پلیس</h3>
          <Badge
            variant="outline"
            className="border-blue-500/30 bg-blue-500/5 text-blue-700 dark:text-blue-300"
          >
            {enabled ? 'فقط مشاهده؛ تنظیم قدیمی نادیده گرفته می‌شود' : 'فقط مشاهده'}
          </Badge>
        </div>
        <Alert className="border-blue-500/30 bg-blue-500/5">
          بازگردانی خودکار موجودی دیجی‌کالا عمداً غیرفعال است. اگر قیمت یا موجودی مقصد با سایت
          اختلاف داشته باشد، فقط در لاگ و بخش تنوع‌ها گزارش می‌شود و بدون اقدام صریح اپراتور تغییر
          نمی‌کند.
        </Alert>
        <p className="text-xs leading-7 text-muted-foreground">
          مقدارهای مورد انتظار و مشاهده‌شده را بررسی کنید. repair دستی باید با نگاشت یکتا، تأیید
          اپراتور و read-back معتبر انجام شود؛ timeout یا پاسخ ناقص مجوز اصلاح نیست.
        </p>
      </CardContent>
    </Card>
  );
}
